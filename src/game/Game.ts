import type { WebGLRenderer } from 'three';
import { QUALITY_PRESETS, type QualityPreset } from '../data/settings';
import type { TetSeason } from '../data/tet';
import type { Steps } from '../utils/Works';
import type { DebugInfo, GameScene } from '../scenes/GameScene';
import { AssetLoadError, type LoadedAssets } from './assets/assetTypes';
import type { AssetManager } from './assets/AssetManager';
import { BOOT_ASSETS } from './assets/manifest';
import { GAME_CONFIG } from './GameConfig';
import { GameLoop, type FrameScheduler } from './GameLoop';
import type { GameFailure, GameStatus } from './GameStatus';
import type { GameInput } from './input/InputManager';
import { LoadingPacer } from './LoadingPacer';
import { developPicture } from './photo/developPicture';
import type { PhotoFacts } from './photo/PhotoView';
import { WebGLUnavailableError } from './rendering/createRenderer';
import { observeViewport, type ViewportSize } from './rendering/observeViewport';
import {
  drawShadows,
  measureShapes,
  prepareShaders,
  type WarmingRenderer,
} from './rendering/warmUp';
import { idleMoment, nextTask, runInSlices } from './runInSlices';

export type GameRenderer = Pick<WebGLRenderer, 'render' | 'setSize' | 'setPixelRatio' | 'dispose'> &
  WarmingRenderer & {
    readonly info: { readonly render: { readonly calls: number; readonly triangles: number } };
  };

export interface GameDependencies {
  readonly canvas: HTMLCanvasElement;
  /** Element whose size drives the canvas resolution. */
  readonly container: HTMLElement;
  readonly assets: AssetManager;
  readonly scheduler: FrameScheduler;
  readonly input: GameInput;
  /** Receives every rendered frame when debugging is on. */
  readonly debugPanel?: { frame(read: () => DebugInfo): void } | undefined;
  createRenderer(canvas: HTMLCanvasElement): GameRenderer;
  /** Step by step, if it takes so long that the loading screen would stand still. */
  createScene(assets: LoadedAssets<typeof BOOT_ASSETS>): GameScene | Steps<GameScene>;
  onStatus(status: GameStatus): void;
  /** Told how long every drawn frame took, in seconds; whoever tunes the quality listens. */
  onFrame?: ((seconds: number) => void) | undefined;
  /** Given every photo that is taken: a canvas of its own, and what is to be written on it. */
  onPicture?: ((picture: HTMLCanvasElement, facts: PhotoFacts) => void) | undefined;
}

/** What the player stops the game for, if not for the menu. */
interface Glance {
  readonly naming?: boolean;
  readonly picture?: boolean;
}

/**
 * Owns the runtime lifecycle: boot, load, title, run, pause, recover, fail and dispose. It reports
 * status outwards and knows nothing about the UI. When the loading bar is full the title is
 * shown, over the world idling behind it; `play` enters the game and `toTitle` leaves it.
 */
export class Game {
  readonly #deps: GameDependencies;
  readonly #loop: GameLoop;
  readonly #loading: LoadingPacer;
  readonly #cleanup = new AbortController();
  #renderer: GameRenderer | null = null;
  #scene: GameScene | null = null;
  /** Aborted when the scene goes, for whatever is still being made for it. */
  #wanted: AbortController | null = null;
  #viewport: ViewportSize | null = null;
  #starting = false;
  /** False while the title is shown: the world idles and nobody plays. */
  #playing = false;
  #paused = false;
  /** Paused for no more than another name for the puppy, or a look at a photo. */
  #glance: 'naming' | 'picture' | null = null;
  #contextLost = false;
  #quality: QualityPreset = QUALITY_PRESETS.high;
  #tet: TetSeason | null = null;

  constructor(deps: GameDependencies) {
    this.#deps = deps;
    this.#loop = new GameLoop(deps.scheduler, {
      update: (dt) => {
        this.#update(dt);
      },
      render: (alpha, frameSeconds) => {
        this.#draw(alpha);
        deps.onFrame?.(frameSeconds);
      },
      onError: (error) => {
        this.#fail(error);
      },
    });
    this.#loading = new LoadingPacer(deps.scheduler, GAME_CONFIG.loading.minDuration, {
      onProgress: (progress) => {
        deps.onStatus({ phase: 'loading', progress });
      },
      onComplete: () => {
        this.#syncRunState();
        void this.#catchUp();
      },
    });
  }

  /**
   * Boots the game, or retries after a failure. Resolves when everything is loaded and the scene is
   * built; the title is shown once the loading bar has caught up. Never rejects: failures become
   * a status.
   */
  async start(): Promise<void> {
    if (this.#starting || this.#scene || this.#isDisposed()) return;
    this.#starting = true;
    try {
      this.#deps.onStatus({ phase: 'booting' });
      this.#renderer ??= this.#initRenderer();
      this.#loading.begin();
      const assets = await this.#deps.assets.load(BOOT_ASSETS, (loaded, total) => {
        // The scene is still to be built, so the bar is never full before it exists.
        this.#loading.advance((loaded / total) * GAME_CONFIG.loading.shares.files);
      });
      if (this.#isDisposed()) return;

      const scene = await this.#raise(assets);
      if (!scene) return;
      this.#scene = scene;
      scene.setQuality(this.#quality);
      if (this.#tet) scene.setTet(this.#tet);
      scene.present('title');
      await this.#warmUp(scene);
      if (this.#scene !== scene) return;
      this.#applyViewport();
      this.#loading.advance(1);
    } catch (error) {
      if (!this.#isDisposed()) this.#fail(error);
    } finally {
      this.#starting = false;
    }
  }

  /** Builds the scene, bit by bit if it can be; null if nobody wants it any more. */
  async #raise(assets: LoadedAssets<typeof BOOT_ASSETS>): Promise<GameScene | null> {
    const made = this.#deps.createScene(assets);
    if (!('next' in made)) return made;
    const { files, scene } = GAME_CONFIG.loading.shares;
    return runInSlices(made, {
      signal: this.#cleanup.signal,
      breathe: nextTask,
      onProgress: (share) => {
        this.#loading.advance(files + (scene - files) * share);
      },
    });
  }

  /** Has the shaders ready before the first picture, which would stand still for them. */
  async #warmUp(scene: GameScene): Promise<void> {
    const renderer = this.#renderer;
    if (!renderer?.compileAsync || this.#cannotDraw()) return;
    const { shares, patience } = GAME_CONFIG.loading;
    if (this.#viewport) scene.resize(this.#viewport.width / this.#viewport.height);
    scene.interpolate(1);
    const options = { signal: this.#cleanup.signal, breathe: nextTask };
    await runInSlices(measureShapes(scene.scene), options);
    const shaders = await runInSlices(prepareShaders(renderer, scene.scene, scene.camera), {
      ...options,
      onProgress: (share) => {
        this.#loading.advance(shares.scene + (1 - shares.scene) * 0.5 * share);
      },
    });
    const enough = new Promise((resolve) => setTimeout(resolve, patience.shaders));
    await Promise.race([shaders?.ready, enough]);
    if (this.#cannotDraw()) return;
    drawShadows(renderer, scene.scene);
    await nextTask();
  }

  /** Makes what could wait until the title was up. */
  async #catchUp(): Promise<void> {
    const steps = this.#scene?.leftovers?.();
    if (!steps) return;
    const { signal } = (this.#wanted = new AbortController());
    try {
      await runInSlices(steps, { signal, breathe: idleMoment });
    } catch (error) {
      if (!signal.aborted) this.#fail(error);
    }
  }

  /** Enters the game from the title. Call it from the press that asks for it. */
  play(): void {
    if (!this.#scene || this.#playing) return;
    this.#playing = true;
    this.#paused = false;
    this.#scene.present('play');
    this.#syncRunState();
  }

  /** Leaves the game for the title. A game with a dog that is running is given up. */
  toTitle(): void {
    if (!this.#scene || !this.#playing) return;
    this.#playing = false;
    this.#paused = false;
    this.#scene.respawnPlayer();
    this.#scene.present('title');
    this.#syncRunState();
  }

  /** Pauses the game. Behind the title there is nothing to pause. */
  pause({ naming = false, picture = false }: Glance = {}): void {
    if (!this.#playing) return;
    // Whoever thinks of a name while the tab is hidden still does so when they are back.
    const before = this.#paused ? this.#glance : null;
    this.#glance = naming ? 'naming' : picture ? 'picture' : before;
    this.#paused = true;
    this.#syncRunState();
  }

  /** Continues after a pause. Ignored while the page is still hidden. */
  resume(): void {
    if (document.hidden) return;
    this.#paused = false;
    this.#syncRunState();
  }

  /** Moves the player to the safe spawn and continues. */
  respawnPlayer(): void {
    this.#scene?.respawnPlayer();
    this.resume();
  }

  /** Starts over at the spawn, after the player's progress was erased, and continues. */
  restart(): void {
    this.#scene?.restart();
    this.resume();
  }

  /** Draws with a level of quality from now on. */
  setQuality(quality: QualityPreset): void {
    if (quality === this.#quality) return;
    this.#quality = quality;
    this.#scene?.setQuality(quality);
    this.#applyViewport();
  }

  /** It is Tết from now on, or not any more. */
  setTet(season: TetSeason): void {
    this.#tet = season;
    this.#scene?.setTet(season);
    // Whoever changes it in the menu sees it behind that.
    if (this.#scene && !this.#loading.active) this.#drawSafely();
  }

  dispose(): void {
    if (this.#isDisposed()) return;
    this.#cleanup.abort();
    this.#loading.stop();
    this.#loop.stop();
    this.#deps.input.dispose();
    this.#releaseScene();
    this.#deps.assets.dispose();
    this.#renderer?.dispose();
    this.#renderer = null;
  }

  #isDisposed(): boolean {
    return this.#cleanup.signal.aborted;
  }

  #cannotDraw(): boolean {
    return this.#isDisposed() || this.#contextLost;
  }

  #initRenderer(): GameRenderer {
    const { canvas, container } = this.#deps;
    const renderer = this.#deps.createRenderer(canvas);
    const { signal } = this.#cleanup;

    // Registered after the renderer's own handlers, so Three.js has already reset its GPU state
    // by the time we draw again.
    canvas.addEventListener(
      'webglcontextlost',
      (event) => {
        event.preventDefault();
        this.#contextLost = true;
        this.#syncRunState();
      },
      { signal },
    );
    canvas.addEventListener(
      'webglcontextrestored',
      () => {
        this.#contextLost = false;
        this.#syncRunState();
      },
      { signal },
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        // A game is paused until the player asks for it again; the title just waits.
        if (document.hidden && this.#playing) this.pause();
        else this.#syncRunState();
      },
      { signal },
    );
    const stopObserving = observeViewport(container, (size) => {
      this.#viewport = size;
      this.#applyViewport();
    });
    signal.addEventListener('abort', stopObserving, { once: true });
    return renderer;
  }

  /** Derives loop state and status from the current conditions; the single place that decides. */
  #syncRunState(): void {
    // Nothing is decided before the scene exists and the loading bar is full.
    if (!this.#scene || this.#loading.active) return;
    if (this.#contextLost) {
      this.#halt();
      this.#deps.onStatus({ phase: 'recovering' });
    } else if (!this.#playing) {
      // Behind the title the world idles: drawn while somebody can see it, played by nobody.
      this.#deps.input.disable();
      if (document.hidden) this.#loop.stop();
      else this.#loop.start();
      this.#deps.onStatus({ phase: 'title' });
    } else if (this.#paused) {
      this.#halt();
      const glance = this.#glance;
      if (this.#drawSafely())
        this.#deps.onStatus(glance ? { phase: 'paused', [glance]: true } : { phase: 'paused' });
    } else {
      this.#deps.input.enable();
      this.#loop.start();
      this.#deps.onStatus({ phase: 'running' });
    }
  }

  #halt(): void {
    this.#loop.stop();
    this.#deps.input.disable();
  }

  #update(dt: number): void {
    const actions = this.#deps.input.consume();
    const halts = actions.pausePressed && this.#scene?.holdsEscape !== true;
    if (this.#playing && halts) this.pause();
    else this.#scene?.update(dt, actions);
  }

  #applyViewport(): void {
    if (!this.#viewport || !this.#renderer) return;
    const { width, height, pixelRatio } = this.#viewport;
    this.#renderer.setPixelRatio(Math.min(pixelRatio, this.#quality.pixelRatio));
    this.#renderer.setSize(width, height, false);
    this.#scene?.resize(width / height);
    // Resizing clears the canvas; redraw at once so it neither flickers nor stays blank on pause.
    this.#drawSafely();
  }

  #draw(alpha: number): void {
    if (!this.#scene || !this.#renderer) return;
    this.#takePicture(alpha);
    this.#scene.interpolate(alpha);
    this.#renderer.render(this.#scene.scene, this.#scene.camera);
    this.#deps.debugPanel?.frame(this.#readDebugInfo);
  }

  /** If a photo is due, the scene is drawn for it first, in its own size and from over there. */
  #takePicture(alpha: number): void {
    const [scene, renderer, viewport] = [this.#scene, this.#renderer, this.#viewport];
    if (!scene || !renderer || !viewport) return;
    const facts = scene.expose?.(alpha);
    if (!facts) return;
    const picture = developPicture(renderer, this.#deps.canvas, scene);
    // And back to what the player sees, which is drawn in this same frame.
    renderer.setPixelRatio(Math.min(viewport.pixelRatio, this.#quality.pixelRatio));
    renderer.setSize(viewport.width, viewport.height, false);
    scene.resize(viewport.width / viewport.height);
    if (picture) this.#deps.onPicture?.(picture, facts);
  }

  readonly #readDebugInfo = (): DebugInfo => ({
    ...this.#scene?.debugInfo(),
    drawCalls: this.#renderer?.info.render.calls ?? 0,
    triangles: this.#renderer?.info.render.triangles ?? 0,
  });

  /** Draws outside the loop, where nothing else catches a rendering error. False if it failed. */
  #drawSafely(): boolean {
    try {
      if (!this.#contextLost) this.#draw(1);
      return true;
    } catch (error) {
      this.#fail(error);
      return false;
    }
  }

  #fail(error: unknown): void {
    this.#loading.stop();
    this.#halt();
    this.#releaseScene();
    this.#deps.onStatus({ phase: 'error', failure: toFailure(error) });
  }

  #releaseScene(): void {
    this.#wanted?.abort();
    this.#scene?.dispose();
    this.#scene = null;
    this.#playing = false;
  }
}

function toFailure(error: unknown): GameFailure {
  if (error instanceof WebGLUnavailableError) return { kind: 'webgl-unavailable' };
  if (error instanceof AssetLoadError) return { kind: 'asset', path: error.path };
  return { kind: 'unexpected', message: error instanceof Error ? error.message : String(error) };
}
