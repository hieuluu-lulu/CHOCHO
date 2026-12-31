// @vitest-environment jsdom
import { PerspectiveCamera, Scene, Texture } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetManager } from '../../src/game/assets/AssetManager';
import { Game, type GameDependencies, type GameRenderer } from '../../src/game/Game';
import { QUALITY_PRESETS } from '../../src/data/settings';
import { GAME_CONFIG } from '../../src/game/GameConfig';
import type { GameStatus } from '../../src/game/GameStatus';
import type { GameInput } from '../../src/game/input/InputManager';
import { WebGLUnavailableError } from '../../src/game/rendering/createRenderer';
import type { GameScene } from '../../src/scenes/GameScene';
import { FakeScheduler } from './FakeScheduler';
import { actionsWith } from './actionsWith';

function setHidden(hidden: boolean): void {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
  document.dispatchEvent(new Event('visibilitychange'));
}

function setup(overrides: Partial<GameDependencies> = {}) {
  const scheduler = new FakeScheduler();
  const statuses: GameStatus[] = [];
  const canvas = document.createElement('canvas');
  const container = document.createElement('div');
  vi.spyOn(container, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(container, 'clientHeight', 'get').mockReturnValue(400);

  const renderer = {
    render: vi.fn(),
    setSize: vi.fn(),
    setPixelRatio: vi.fn(),
    dispose: vi.fn(),
    info: { render: { calls: 3, triangles: 12 } },
  } satisfies GameRenderer;
  const scene = {
    scene: new Scene(),
    camera: new PerspectiveCamera(),
    update: vi.fn(),
    interpolate: vi.fn(),
    resize: vi.fn(),
    respawnPlayer: vi.fn(),
    restart: vi.fn(),
    present: vi.fn(),
    setQuality: vi.fn(),
    setTet: vi.fn(),
    debugInfo: () => ({ x: 1 }),
    dispose: vi.fn(),
  } satisfies GameScene;
  const input = {
    enable: vi.fn(),
    disable: vi.fn(),
    consume: vi.fn(() => actionsWith({})),
    dispose: vi.fn(),
  } satisfies GameInput;
  const loadTexture = vi.fn(() => Promise.resolve(new Texture()));
  const createRenderer = vi.fn(() => renderer);

  const game = new Game({
    canvas,
    container,
    scheduler,
    input,
    assets: new AssetManager(
      { texture: loadTexture, model: () => Promise.reject(new Error('unused')) },
      '/',
    ),
    createRenderer,
    createScene: () => scene,
    onStatus: (status) => statuses.push(status),
    ...overrides,
  });
  return { game, scheduler, statuses, canvas, renderer, scene, input, loadTexture, createRenderer };
}

const isLoading = (status: GameStatus | undefined): boolean =>
  status?.phase === 'booting' || status?.phase === 'loading';

/** Lets animation frames pass until the loading bar is full and the game has been entered. */
function fillLoadingBar({ scheduler, statuses }: ReturnType<typeof setup>): void {
  for (let frame = 0; frame < 1000 && isLoading(statuses.at(-1)); frame += 1) scheduler.frame();
}

/** Boots the game and sits through the loading screen, to the title. */
async function load(context: ReturnType<typeof setup>): Promise<void> {
  await context.game.start();
  fillLoadingBar(context);
}

/** Boots the game, sits through the loading screen and presses play, as a player does. */
async function boot(context: ReturnType<typeof setup>): Promise<void> {
  await load(context);
  context.game.play();
}

/** Lets everything that is already resolved be delivered. */
const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

/** What the loading bar showed, in the order it was reported. */
const shownProgress = (statuses: readonly GameStatus[]): number[] =>
  statuses.flatMap((status) => (status.phase === 'loading' ? [status.progress] : []));

describe('Game', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('boots, fills the loading bar over its minimum time and then shows the title', async () => {
    const { game, scheduler, statuses, renderer, scene, input } = setup();
    const seconds = GAME_CONFIG.loading.minDuration;
    await game.start();

    // Everything is loaded at once, but the bar has not moved yet.
    expect(statuses).toEqual([{ phase: 'booting' }]);
    expect(renderer.setSize).toHaveBeenCalledWith(800, 400, false);
    expect(scene.resize).toHaveBeenCalledWith(2);

    scheduler.frame();
    expect(statuses.at(-1)).toEqual({ phase: 'loading', progress: 0 });
    // Five frames of a tenth of the minimum time each: half full.
    for (let frame = 0; frame < 5; frame += 1) scheduler.frame(seconds * 100);
    expect(shownProgress(statuses).at(-1)).toBeCloseTo(0.5);

    // Until the bar is full the game is not entered: nothing is simulated, no input is taken.
    for (let frame = 0; frame < 4; frame += 1) scheduler.frame(seconds * 100);
    expect(shownProgress(statuses).at(-1)).toBeCloseTo(0.9);
    expect(statuses.every(isLoading)).toBe(true);
    expect(scene.update).not.toHaveBeenCalled();
    expect(input.enable).not.toHaveBeenCalled();
    expect(scheduler.pendingCount).toBe(1);

    // One more frame takes it past the minimum time: the bar is full, and it is seen full.
    scheduler.frame(seconds * 110);
    expect(statuses.at(-1)).toEqual({ phase: 'loading', progress: 1 });
    expect(input.enable).not.toHaveBeenCalled();
    scheduler.frame(GAME_CONFIG.loading.fullHold * 500);
    expect(statuses.at(-1)).toEqual({ phase: 'loading', progress: 1 });
    // A moment later the title is shown, over the world that idles behind it.
    scheduler.frame(GAME_CONFIG.loading.fullHold * 600);
    expect(statuses.slice(-2)).toEqual([{ phase: 'loading', progress: 1 }, { phase: 'title' }]);
    expect(scene.present).toHaveBeenCalledExactlyOnceWith('title');
    expect(input.enable).not.toHaveBeenCalled();

    const shown = shownProgress(statuses);
    expect(shown).toEqual([...shown].sort((a, b) => a - b));

    // The world is simulated and drawn, but nobody plays in it and nothing is paused in it.
    scheduler.frame();
    scheduler.frame(20);
    expect(scene.update).toHaveBeenCalledOnce();
    game.pause();
    expect(statuses.at(-1)).toEqual({ phase: 'title' });

    game.play();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
    expect(statuses.filter(({ phase }) => phase === 'running')).toHaveLength(1);
    expect(scene.present).toHaveBeenLastCalledWith('play');
    expect(input.enable).toHaveBeenCalledOnce();
    // Pressing play twice enters once.
    game.play();
    expect(scene.present).toHaveBeenCalledTimes(2);
  });

  it('pauses only for a name, and says so for as long as that takes', async () => {
    const context = setup();
    const { game, statuses } = context;
    await boot(context);
    game.pause({ naming: true });
    expect(statuses.at(-1)).toEqual({ phase: 'paused', naming: true });
    // The tab is hidden meanwhile.
    game.pause();
    expect(statuses.at(-1)).toEqual({ phase: 'paused', naming: true });
    game.resume();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
    game.pause();
    expect(statuses.at(-1)).toEqual({ phase: 'paused' });
  });

  it('leaves the game for the title, giving up what was going on, and comes back', async () => {
    const context = setup();
    const { game, scheduler, statuses, scene, input } = context;
    await boot(context);
    game.pause();
    input.disable.mockClear();
    game.toTitle();
    expect(statuses.at(-1)).toEqual({ phase: 'title' });
    expect(scene.respawnPlayer).toHaveBeenCalledOnce();
    expect(scene.present).toHaveBeenLastCalledWith('title');
    expect(input.disable).toHaveBeenCalled();
    // The world behind the title runs again, although the game was paused.
    expect(scheduler.pendingCount).toBe(1);
    // The pause key means nothing there.
    input.consume.mockReturnValueOnce(actionsWith({ pausePressed: true }));
    scheduler.frame();
    scheduler.frame(20);
    expect(statuses.at(-1)).toEqual({ phase: 'title' });
    game.toTitle();
    expect(scene.respawnPlayer).toHaveBeenCalledOnce();

    game.play();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
  });

  it('stops drawing the title while nobody can see it, and goes on when somebody can', async () => {
    const context = setup();
    const { scheduler, statuses } = context;
    await load(context);
    expect(scheduler.pendingCount).toBe(1);
    setHidden(true);
    expect(statuses.at(-1)).toEqual({ phase: 'title' });
    expect(scheduler.pendingCount).toBe(0);
    setHidden(false);
    expect(statuses.at(-1)).toEqual({ phase: 'title' });
    expect(scheduler.pendingCount).toBe(1);
  });

  it('draws with the quality it is given: pixels at once, the rest through the scene', async () => {
    vi.stubGlobal('devicePixelRatio', 3);
    const context = setup();
    const { game, renderer, scene } = context;
    game.setQuality(QUALITY_PRESETS.medium);
    await load(context);
    // The scene is told as soon as there is one.
    expect(scene.setQuality).toHaveBeenCalledExactlyOnceWith(QUALITY_PRESETS.medium);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1.5);
    game.setQuality(QUALITY_PRESETS.low);
    expect(scene.setQuality).toHaveBeenLastCalledWith(QUALITY_PRESETS.low);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1);
    // The same again changes nothing.
    renderer.setPixelRatio.mockClear();
    game.setQuality(QUALITY_PRESETS.low);
    expect(renderer.setPixelRatio).not.toHaveBeenCalled();
  });

  it('says how long every frame took, for whoever tunes the quality', async () => {
    const frames: number[] = [];
    const context = setup({ onFrame: (seconds) => frames.push(seconds) });
    await load(context);
    context.scheduler.frame();
    context.scheduler.frame(20);
    context.scheduler.frame(25);
    expect(frames).toEqual([0, 0.02, 0.025]);
  });

  it('reports the loading bar in steps of at least one percent', async () => {
    const { game, scheduler, statuses } = setup();
    await game.start();
    // A quarter of the minimum time in frames of a millisecond.
    for (let frame = 0; frame < GAME_CONFIG.loading.minDuration * 250; frame += 1) {
      scheduler.frame(1);
    }
    const shown = shownProgress(statuses);
    expect(shown[0]).toBe(0);
    expect(shown.at(-1)).toBeCloseTo(0.25, 1);
    expect(shown.length).toBeGreaterThan(20);
    expect(shown.length).toBeLessThanOrEqual(26);
    shown.slice(1).forEach((value, index) => {
      expect(value - (shown[index] ?? NaN)).toBeGreaterThanOrEqual(0.01);
    });
  });

  it('does not let one long frame fill the loading bar', async () => {
    const { game, scheduler, statuses } = setup();
    await game.start();
    scheduler.frame();
    // The tab was away for a minute; the bar carries on from where it was.
    scheduler.frame(60_000);
    expect(isLoading(statuses.at(-1))).toBe(true);
    expect(shownProgress(statuses).at(-1)).toBeLessThan(0.2);
  });

  it('never shows more than is really loaded, and waits for slow files', async () => {
    const slow = Promise.withResolvers<Texture>();
    const context = setup();
    const { game, scheduler, statuses, loadTexture, scene } = context;
    loadTexture.mockReturnValueOnce(slow.promise);
    const starting = game.start();
    // Let the five other files arrive.
    await settle();

    // Far longer than the bar takes by itself.
    for (let frame = 0; frame < 40; frame += 1) scheduler.frame(250);
    // Five of six files; the rest of the bar is for building the scene.
    const five = (5 / 6) * GAME_CONFIG.loading.shares.files;
    expect(Math.max(...shownProgress(statuses))).toBeCloseTo(five);
    expect(isLoading(statuses.at(-1))).toBe(true);
    expect(scene.update).not.toHaveBeenCalled();

    slow.resolve(new Texture());
    await starting;
    // The rest of the bar is swept up to, not jumped to.
    const before = shownProgress(statuses).length;
    scheduler.frame();
    expect(isLoading(statuses.at(-1))).toBe(true);
    fillLoadingBar(context);
    expect(statuses.slice(-2)).toEqual([{ phase: 'loading', progress: 1 }, { phase: 'title' }]);
    const sweep = [five, ...shownProgress(statuses).slice(before)];
    expect(sweep.length).toBeGreaterThan(8);
    sweep.slice(1).forEach((value, index) => {
      expect(value - (sweep[index] ?? NaN)).toBeLessThan(0.05);
    });
  });

  it('keeps the loading bar short of full until the scene is built', async () => {
    let shownWhileBuilding = NaN;
    const context: ReturnType<typeof setup> = setup({
      createScene: () => {
        // All six files are in and plenty of time has passed, but the scene is not there yet.
        for (let frame = 0; frame < 40; frame += 1) context.scheduler.frame(250);
        shownWhileBuilding = Math.max(...shownProgress(context.statuses));
        return context.scene;
      },
    });
    await context.game.start();
    expect(shownWhileBuilding).toBeCloseTo(GAME_CONFIG.loading.shares.files);
    expect(isLoading(context.statuses.at(-1))).toBe(true);

    fillLoadingBar(context);
    expect(context.statuses.slice(-2)).toEqual([
      { phase: 'loading', progress: 1 },
      { phase: 'title' },
    ]);
  });

  it('caps the pixel ratio', async () => {
    vi.stubGlobal('devicePixelRatio', 3);
    const { game, renderer } = setup();
    await game.start();
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(2);
  });

  it('pauses when hidden and resumes only on request while visible', async () => {
    const context = setup();
    const { game, scheduler, statuses } = context;
    await boot(context);

    setHidden(true);
    expect(statuses.at(-1)).toEqual({ phase: 'paused' });
    expect(scheduler.pendingCount).toBe(0);

    game.resume();
    expect(statuses.at(-1)).toEqual({ phase: 'paused' });

    setHidden(false);
    expect(statuses.at(-1)).toEqual({ phase: 'paused' });

    game.resume();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
    expect(scheduler.pendingCount).toBe(1);
  });

  it('passes input to the scene and only accepts it while running', async () => {
    const context = setup();
    const { game, scheduler, scene, input } = context;
    expect(input.enable).not.toHaveBeenCalled();
    await game.start();
    // While the loading bar fills, no input is taken either; nor at the title.
    expect(input.enable).not.toHaveBeenCalled();
    fillLoadingBar(context);
    expect(input.enable).not.toHaveBeenCalled();
    game.play();
    expect(input.enable).toHaveBeenCalledOnce();

    const actions = actionsWith({ moveY: 1 });
    input.consume.mockReturnValueOnce(actions);
    scheduler.frame();
    scheduler.frame(20);
    expect(scene.update).toHaveBeenCalledExactlyOnceWith(expect.any(Number), actions);

    input.disable.mockClear();
    game.pause();
    expect(input.disable).toHaveBeenCalledOnce();
  });

  it('pauses on the pause action without simulating that step', async () => {
    const context = setup();
    const { scheduler, statuses, scene, input } = context;
    await boot(context);
    input.consume.mockReturnValueOnce(actionsWith({ pausePressed: true }));
    scheduler.frame();
    scheduler.frame(20);
    expect(statuses.at(-1)).toEqual({ phase: 'paused' });
    expect(scene.update).not.toHaveBeenCalled();
    expect(scheduler.pendingCount).toBe(0);
  });

  it('respawns the player from the pause menu and continues', async () => {
    const context = setup();
    const { game, statuses, scene } = context;
    await boot(context);
    game.pause();
    game.respawnPlayer();
    expect(scene.respawnPlayer).toHaveBeenCalledOnce();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
  });

  it('feeds the debug panel with scene and renderer values', async () => {
    const seen: unknown[] = [];
    const context = setup({
      debugPanel: { frame: (read) => seen.push(read()) },
    });
    await boot(context);
    context.scheduler.frame();
    expect(seen.at(-1)).toEqual({ x: 1, drawCalls: 3, triangles: 12 });
  });

  it('shows the title, undrawn, when loading finishes in a hidden tab', async () => {
    const context = setup();
    const { game, scheduler, statuses, input } = context;
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    await load(context);
    expect(statuses.slice(-2)).toEqual([{ phase: 'loading', progress: 1 }, { phase: 'title' }]);
    expect(scheduler.pendingCount).toBe(0);
    expect(input.enable).not.toHaveBeenCalled();
    // Whoever comes back finds the title, not a pause: there was nothing to pause.
    setHidden(false);
    expect(statuses.at(-1)).toEqual({ phase: 'title' });
    expect(scheduler.pendingCount).toBe(1);
    game.play();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
  });

  it('remembers nothing of a tab that was hidden while it loaded', async () => {
    const context = setup();
    const { game, scheduler, statuses } = context;
    await game.start();
    scheduler.frame();
    scheduler.frame(500);

    setHidden(true);
    expect(isLoading(statuses.at(-1))).toBe(true);
    setHidden(false);
    expect(isLoading(statuses.at(-1))).toBe(true);

    fillLoadingBar(context);
    expect(statuses.slice(-2)).toEqual([{ phase: 'loading', progress: 1 }, { phase: 'title' }]);
    expect(scheduler.pendingCount).toBe(1);
  });

  it('redraws after a resize while paused', async () => {
    const context = setup();
    const { renderer } = context;
    await boot(context);
    setHidden(true);
    renderer.render.mockClear();

    vi.stubGlobal('devicePixelRatio', 1.5);
    window.dispatchEvent(new Event('resize'));
    expect(renderer.render).toHaveBeenCalledOnce();
  });

  it('shows the recovery notice after loading when the context was lost meanwhile', async () => {
    const context = setup();
    const { game, canvas, scheduler, statuses } = context;
    await game.start();
    scheduler.frame();

    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(isLoading(statuses.at(-1))).toBe(true);
    fillLoadingBar(context);
    expect(statuses.at(-1)).toEqual({ phase: 'recovering' });
    expect(scheduler.pendingCount).toBe(0);

    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(statuses.at(-1)).toEqual({ phase: 'title' });
  });

  it('recovers from a lost context and keeps an earlier pause', async () => {
    const context = setup();
    const { canvas, scheduler, statuses } = context;
    await boot(context);

    const lost = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(lost);
    expect(lost.defaultPrevented).toBe(true);
    expect(statuses.at(-1)).toEqual({ phase: 'recovering' });
    expect(scheduler.pendingCount).toBe(0);

    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(statuses.at(-1)).toEqual({ phase: 'running' });

    canvas.dispatchEvent(new Event('webglcontextlost'));
    setHidden(true);
    expect(statuses.at(-1)).toEqual({ phase: 'recovering' });
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(statuses.at(-1)).toEqual({ phase: 'paused' });
  });

  it('reports a failed asset and recovers on retry with the same renderer', async () => {
    const context = setup();
    const { game, scheduler, statuses, loadTexture, createRenderer } = context;
    loadTexture.mockRejectedValueOnce(new Error('offline'));
    await game.start();
    expect(statuses.at(-1)).toEqual({
      phase: 'error',
      failure: { kind: 'asset', path: 'textures/paving.png' },
    });
    // The loading bar is gone with the failure.
    expect(scheduler.pendingCount).toBe(0);

    await load(context);
    expect(statuses.at(-1)).toEqual({ phase: 'title' });
    expect(createRenderer).toHaveBeenCalledOnce();
  });

  it('shows a failure in the middle of loading and starts the bar from zero on retry', async () => {
    const broken = Promise.withResolvers<Texture>();
    const context = setup();
    const { game, scheduler, statuses, loadTexture } = context;
    loadTexture.mockReturnValueOnce(broken.promise);
    const starting = game.start();
    await settle();
    scheduler.frame();
    for (let frame = 0; frame < 4; frame += 1) scheduler.frame(250);
    expect(shownProgress(statuses).at(-1)).toBeGreaterThan(0);

    broken.reject(new Error('offline'));
    await starting;
    expect(statuses.at(-1)?.phase).toBe('error');
    expect(scheduler.pendingCount).toBe(0);
    scheduler.frame(250);
    expect(statuses.at(-1)?.phase).toBe('error');

    const failedAt = statuses.length;
    await game.start();
    scheduler.frame();
    expect(statuses.slice(failedAt)).toEqual([
      { phase: 'booting' },
      { phase: 'loading', progress: 0 },
    ]);
    fillLoadingBar(context);
    expect(statuses.at(-1)).toEqual({ phase: 'title' });
    // The retry took its full time as well.
    expect(shownProgress(statuses.slice(failedAt)).length).toBeGreaterThan(50);
  });

  it('reports missing WebGL support', async () => {
    const { game, statuses } = setup({
      createRenderer: () => {
        throw new WebGLUnavailableError();
      },
    });
    await game.start();
    expect(statuses.at(-1)).toEqual({ phase: 'error', failure: { kind: 'webgl-unavailable' } });
  });

  it('turns a runtime exception into an error and can restart', async () => {
    const context = setup();
    const { scheduler, statuses, scene } = context;
    await boot(context);
    scene.interpolate.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    scheduler.frame();
    expect(statuses.at(-1)).toEqual({
      phase: 'error',
      failure: { kind: 'unexpected', message: 'boom' },
    });
    expect(scene.dispose).toHaveBeenCalledOnce();

    // The retry leads to the title again, as every start does.
    await load(context);
    expect(statuses.at(-1)).toEqual({ phase: 'title' });
    context.game.play();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
  });

  it('reports an error, not a full loading bar, when the scene cannot be drawn', async () => {
    const context = setup();
    const { game, scheduler, statuses, renderer } = context;
    renderer.render.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    await game.start();
    expect(statuses.at(-1)?.phase).toBe('error');
    expect(scheduler.pendingCount).toBe(0);
  });

  it('reports an error, not a pause, when the pause redraw fails', async () => {
    const context = setup();
    const { statuses, renderer } = context;
    await boot(context);
    renderer.render.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    setHidden(true);
    expect(statuses.at(-1)?.phase).toBe('error');
  });

  it('releases everything on dispose and ignores later events', async () => {
    const context = setup();
    const { game, canvas, scheduler, statuses, renderer, scene, input } = context;
    await boot(context);
    game.dispose();
    expect(input.dispose).toHaveBeenCalledOnce();
    expect(scene.dispose).toHaveBeenCalledOnce();
    expect(renderer.dispose).toHaveBeenCalledOnce();
    expect(scheduler.pendingCount).toBe(0);

    const count = statuses.length;
    setHidden(true);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    window.dispatchEvent(new Event('resize'));
    await game.start();
    expect(statuses).toHaveLength(count);
  });

  it('does not come alive when disposed while loading', async () => {
    const pending = Promise.withResolvers<Texture>();
    const { game, scheduler, statuses, loadTexture } = setup();
    loadTexture.mockReturnValueOnce(pending.promise);
    const starting = game.start();
    scheduler.frame();
    expect(scheduler.pendingCount).toBe(1);

    game.dispose();
    expect(scheduler.pendingCount).toBe(0);
    pending.resolve(new Texture());
    await starting;
    scheduler.frame(250);
    expect(statuses.at(-1)).toEqual({ phase: 'loading', progress: 0 });
  });

  it('stops the loading bar when disposed after the scene is built', async () => {
    const { game, scheduler, statuses, scene } = setup();
    await game.start();
    scheduler.frame();
    scheduler.frame(250);
    const count = statuses.length;

    game.dispose();
    expect(scheduler.pendingCount).toBe(0);
    expect(scene.dispose).toHaveBeenCalledOnce();
    for (let frame = 0; frame < 20; frame += 1) scheduler.frame(250);
    expect(statuses).toHaveLength(count);
  });

  it('starts over at the spawn and continues when the progress was erased', async () => {
    const context = setup();
    const { game, scene, statuses } = context;
    await boot(context);
    game.pause();
    game.restart();
    expect(scene.restart).toHaveBeenCalledOnce();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
  });

  it('starts over behind the title too, and stays there', async () => {
    const context = setup();
    const { game, scene, statuses } = context;
    await load(context);
    game.restart();
    expect(scene.restart).toHaveBeenCalledOnce();
    expect(statuses.at(-1)).toEqual({ phase: 'title' });
  });
});
