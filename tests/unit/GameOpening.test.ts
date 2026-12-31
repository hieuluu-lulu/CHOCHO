// @vitest-environment jsdom
import { PerspectiveCamera, Scene, Texture } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetManager } from '../../src/game/assets/AssetManager';
import { Game, type GameRenderer } from '../../src/game/Game';
import { GAME_CONFIG } from '../../src/game/GameConfig';
import type { GameStatus } from '../../src/game/GameStatus';
import type { GameInput } from '../../src/game/input/InputManager';
import type { GameScene } from '../../src/scenes/GameScene';
import type { Steps } from '../../src/utils/Works';
import { actionsWith } from './actionsWith';
import { FakeScheduler } from './FakeScheduler';

const { slice, patience } = GAME_CONFIG.loading;

/** Keeps the computer busy for longer than one slice. */
function toil(): void {
  const until = performance.now() + slice + 1;
  while (performance.now() < until);
}

/** A game whose scene takes several slices to build, and has some left for after the title. */
function setup({ steps = 4, compileAsync = null as (() => Promise<object>) | null } = {}) {
  const scheduler = new FakeScheduler();
  const statuses: GameStatus[] = [];
  const log = { built: 0, cleared: false, left: 0 };
  const seen: string[] = [];
  const renderer = {
    render: vi.fn(() => seen.push('render')),
    setSize: vi.fn(),
    setPixelRatio: vi.fn(),
    dispose: vi.fn(),
    info: { render: { calls: 3, triangles: 12 } },
    ...(compileAsync ? { compileAsync: compileAsync as never } : {}),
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
    debugInfo: () => ({}),
    dispose: vi.fn(),
    *leftovers(): Steps<void> {
      for (let step = 1; step <= 4; step += 1) {
        toil();
        log.left = step;
        yield step / 4;
      }
    },
  } satisfies GameScene;
  /** Runs after each step of the building. */
  const between = vi.fn<(step: number) => void>();
  function* createScene(): Steps<GameScene> {
    try {
      for (let step = 1; step <= steps; step += 1) {
        toil();
        log.built = step;
        between(step);
        yield step / steps;
      }
      return scene;
    } finally {
      log.cleared = true;
    }
  }
  const input = {
    enable: vi.fn(),
    disable: vi.fn(),
    consume: vi.fn(() => actionsWith({})),
    dispose: vi.fn(),
  } satisfies GameInput;
  const container = document.createElement('div');
  vi.spyOn(container, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(container, 'clientHeight', 'get').mockReturnValue(400);
  const game = new Game({
    canvas: document.createElement('canvas'),
    container,
    scheduler,
    input,
    assets: new AssetManager(
      {
        texture: () => Promise.resolve(new Texture()),
        model: () => Promise.reject(new Error('unused')),
      },
      '/',
    ),
    createRenderer: () => renderer,
    createScene,
    onStatus: (status) => statuses.push(status),
  });
  const phases = (): string[] => statuses.map(({ phase }) => phase);
  const toTitle = (): void => {
    for (let frame = 0; frame < 1000 && !phases().includes('title'); frame += 1) scheduler.frame();
  };
  return { game, scheduler, statuses, phases, log, seen, renderer, scene, between, toTitle };
}

describe('opening the game bit by bit', () => {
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

  it('lets the loading screen move while the scene is built, and shows how far it is', async () => {
    const { game, scheduler, statuses, between, toTitle, phases, scene } = setup();
    const bars: number[] = [];
    between.mockImplementation(() => {
      // Long enough for the bar to arrive wherever it may go to by now.
      for (let frame = 0; frame < 12; frame += 1) scheduler.frame(250);
      const last = statuses.at(-1);
      bars.push(last?.phase === 'loading' ? last.progress : NaN);
    });
    await game.start();
    expect(bars).toHaveLength(4);
    expect(bars).toEqual([...bars].sort((a, b) => a - b));
    expect(new Set(bars).size).toBe(4);
    expect(Math.max(...bars)).toBeLessThan(1);
    expect(scene.present).toHaveBeenCalledExactlyOnceWith('title');
    toTitle();
    expect(phases().at(-1)).toBe('title');
  });

  it('stops building when the page is left, and shows nothing any more', async () => {
    const { game, between, log, scene, toTitle, phases, scheduler } = setup({ steps: 6 });
    between.mockImplementation((step) => {
      if (step === 2) game.dispose();
    });
    await game.start();
    expect(log).toEqual({ built: 2, cleared: true, left: 0 });
    toTitle();
    expect(phases()).not.toContain('title');
    expect(phases()).not.toContain('error');
    expect(scene.present).not.toHaveBeenCalled();
    expect(scheduler.pendingCount).toBe(0);
  });

  it('says so when the building fails half way, and starts afresh on retry', async () => {
    const { game, between, log, toTitle, phases, statuses } = setup();
    between.mockImplementationOnce(() => {
      throw new Error('no wood');
    });
    await game.start();
    expect(statuses.at(-1)).toEqual({
      phase: 'error',
      failure: { kind: 'unexpected', message: 'no wood' },
    });
    expect(log.cleared).toBe(true);
    await game.start();
    toTitle();
    expect(phases().at(-1)).toBe('title');
  });

  it('makes what can wait only once the title is up', async () => {
    const { game, log, toTitle, phases } = setup();
    await game.start();
    expect(log.left).toBe(0);
    toTitle();
    expect(phases().at(-1)).toBe('title');
    await vi.waitFor(() => {
      expect(log.left).toBe(4);
    });
  });

  it('makes nothing more for a scene that is gone', async () => {
    const { game, log, toTitle, phases } = setup();
    await game.start();
    toTitle();
    expect(log.left).toBeLessThan(4);
    game.dispose();
    const { left } = log;
    await new Promise((resolve) => setTimeout(resolve, 3 * patience.turn));
    expect(log.left).toBe(left);
    expect(phases()).not.toContain('error');
  });

  it('has the shaders translated before the first picture', async () => {
    const ready = Promise.withResolvers<object>();
    const context = setup({
      compileAsync: () => {
        context.seen.push('compile');
        return ready.promise;
      },
    });
    const { game, seen, scene } = context;
    const { Mesh, BoxGeometry, MeshBasicMaterial } = await import('three');
    scene.scene.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial()));
    const starting = game.start();
    await vi.waitFor(() => {
      expect(seen).toEqual(['compile']);
    });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(seen).toEqual(['compile']);
    ready.resolve({});
    await starting;
    expect(seen[1]).toBe('render');
  });

  it('does not wait for the shaders for ever', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      const context = setup({ steps: 1, compileAsync: () => new Promise(() => undefined) });
      const { game, scene, toTitle, phases } = context;
      const { Mesh, BoxGeometry, MeshBasicMaterial } = await import('three');
      scene.scene.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial()));
      const started = vi.fn();
      const starting = game.start().then(started);
      for (let turn = 0; turn < 200 && started.mock.calls.length === 0; turn += 1) {
        await new Promise((resolve) => setImmediate(resolve));
        await vi.advanceTimersByTimeAsync(patience.shaders / 20);
      }
      expect(started).toHaveBeenCalledOnce();
      await starting;
      toTitle();
      expect(phases().at(-1)).toBe('title');
    } finally {
      vi.useRealTimers();
    }
  });
});
