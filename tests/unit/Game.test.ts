import { PerspectiveCamera, Scene, Texture } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetManager } from '../../src/game/assets/AssetManager';
import { Game, type GameDependencies, type GameRenderer } from '../../src/game/Game';
import type { GameStatus } from '../../src/game/GameStatus';
import type { GameInput } from '../../src/game/input/InputManager';
import { WebGLUnavailableError } from '../../src/game/rendering/createRenderer';
import type { GameScene } from '../../src/scenes/GameScene';
import { FakeScheduler } from './FakeScheduler';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';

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
      {
        texture: loadTexture,
        model: () => Promise.reject(new Error('unused')),
        signs: () => Promise.resolve(createFakeAssets().signs),
      },
      '/',
    ),
    createRenderer,
    createScene: () => scene,
    onStatus: (status) => statuses.push(status),
    ...overrides,
  });
  return { game, scheduler, statuses, canvas, renderer, scene, input, loadTexture, createRenderer };
}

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

  it('boots, loads and runs', async () => {
    const { game, scheduler, statuses, renderer, scene } = setup();
    await game.start();

    expect(statuses).toEqual([
      { phase: 'booting' },
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((loaded) => ({ phase: 'loading', loaded, total: 8 })),
      { phase: 'running' },
    ]);
    expect(renderer.setSize).toHaveBeenCalledWith(800, 400, false);
    expect(scene.resize).toHaveBeenCalledWith(2);

    scheduler.frame();
    scheduler.frame(20);
    expect(scene.update).toHaveBeenCalledOnce();
  });

  it('caps the pixel ratio', async () => {
    vi.stubGlobal('devicePixelRatio', 3);
    const { game, renderer } = setup();
    await game.start();
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(2);
  });

  it('pauses when hidden and resumes only on request while visible', async () => {
    const { game, scheduler, statuses } = setup();
    await game.start();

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
    const { game, scheduler, scene, input } = setup();
    expect(input.enable).not.toHaveBeenCalled();
    await game.start();
    expect(input.enable).toHaveBeenCalledOnce();

    const actions = actionsWith({ moveY: 1 });
    input.consume.mockReturnValueOnce(actions);
    scheduler.frame();
    scheduler.frame(20);
    expect(scene.update).toHaveBeenCalledExactlyOnceWith(expect.any(Number), actions);

    game.pause();
    expect(input.disable).toHaveBeenCalledOnce();
  });

  it('pauses on the pause action without simulating that step', async () => {
    const { game, scheduler, statuses, scene, input } = setup();
    await game.start();
    input.consume.mockReturnValueOnce(actionsWith({ pausePressed: true }));
    scheduler.frame();
    scheduler.frame(20);
    expect(statuses.at(-1)).toEqual({ phase: 'paused' });
    expect(scene.update).not.toHaveBeenCalled();
    expect(scheduler.pendingCount).toBe(0);
  });

  it('respawns the player from the pause menu and continues', async () => {
    const { game, statuses, scene } = setup();
    await game.start();
    game.pause();
    game.respawnPlayer();
    expect(scene.respawnPlayer).toHaveBeenCalledOnce();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
  });

  it('feeds the debug panel with scene and renderer values', async () => {
    const seen: unknown[] = [];
    const { game, scheduler } = setup({
      debugPanel: { frame: (read) => seen.push(read()) },
    });
    await game.start();
    scheduler.frame();
    expect(seen.at(-1)).toEqual({ x: 1, drawCalls: 3, triangles: 12 });
  });

  it('starts paused when loading finishes in a hidden tab', async () => {
    const { game, scheduler, statuses } = setup();
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    await game.start();
    expect(statuses.at(-1)).toEqual({ phase: 'paused' });
    expect(scheduler.pendingCount).toBe(0);
  });

  it('redraws after a resize while paused', async () => {
    const { game, renderer } = setup();
    await game.start();
    setHidden(true);
    renderer.render.mockClear();

    vi.stubGlobal('devicePixelRatio', 1.5);
    window.dispatchEvent(new Event('resize'));
    expect(renderer.render).toHaveBeenCalledOnce();
  });

  it('recovers from a lost context and keeps an earlier pause', async () => {
    const { game, canvas, scheduler, statuses } = setup();
    await game.start();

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
    const { game, statuses, loadTexture, createRenderer } = setup();
    loadTexture.mockRejectedValueOnce(new Error('offline'));
    await game.start();
    expect(statuses.at(-1)).toEqual({
      phase: 'error',
      failure: { kind: 'asset', path: 'textures/paving.png' },
    });

    await game.start();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
    expect(createRenderer).toHaveBeenCalledOnce();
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
    const { game, scheduler, statuses, scene } = setup();
    await game.start();
    scene.interpolate.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    scheduler.frame();
    expect(statuses.at(-1)).toEqual({
      phase: 'error',
      failure: { kind: 'unexpected', message: 'boom' },
    });
    expect(scene.dispose).toHaveBeenCalledOnce();

    await game.start();
    expect(statuses.at(-1)).toEqual({ phase: 'running' });
  });

  it('reports an error, not a pause, when the pause redraw fails', async () => {
    const { game, statuses, renderer } = setup();
    await game.start();
    renderer.render.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    setHidden(true);
    expect(statuses.at(-1)?.phase).toBe('error');
  });

  it('releases everything on dispose and ignores later events', async () => {
    const { game, canvas, scheduler, statuses, renderer, scene, input } = setup();
    await game.start();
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
    const { game, statuses, loadTexture } = setup();
    loadTexture.mockReturnValueOnce(pending.promise);
    const starting = game.start();
    game.dispose();
    pending.resolve(new Texture());
    await starting;
    expect(statuses.at(-1)).toEqual({ phase: 'loading', loaded: 0, total: 8 });
  });
});
