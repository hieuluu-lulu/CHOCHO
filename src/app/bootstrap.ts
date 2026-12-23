import { createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AssetManager } from '../game/assets/AssetManager';
import { createAssetLoaders } from '../game/assets/createAssetLoaders';
import { DebugPanel } from '../game/debug/DebugPanel';
import { Game } from '../game/Game';
import { InputManager } from '../game/input/InputManager';
import { SaveStore, type KeyValueStorage } from '../game/save/SaveStore';
import { ProgressSystem } from '../game/systems/ProgressSystem';
import { createRenderer } from '../game/rendering/createRenderer';
import { NeighborhoodScene } from '../scenes/NeighborhoodScene';
import { PracticeScene } from '../scenes/PracticeScene';
import { App } from '../ui/App';
import { ErrorBoundary } from '../ui/components/ErrorBoundary';
import { createGameStore, createHudStore } from './gameStore';

/** Composition root: wires the game, the store and the UI together and starts booting. */
export function bootstrap(): void {
  const container = requireElement('#game-root', HTMLElement);
  const canvas = requireElement('#game-canvas', HTMLCanvasElement);
  const uiRoot = requireElement('#ui-root', HTMLElement);

  const store = createGameStore();
  const hud = createHudStore();
  const input = new InputManager(canvas);
  const query = new URLSearchParams(window.location.search);
  const debug = query.has('debug');
  // The practice yard is the test arena for movement and dogs; the game plays in the neighbourhood.
  const practice = query.get('scene') === 'practice';
  const Scene = practice ? PracticeScene : NeighborhoodScene;
  // What happens in the practice yard stays there.
  const progress = practice
    ? new ProgressSystem({ missions: [] })
    : new ProgressSystem({ store: new SaveStore(openStorage()) });
  const game = new Game({
    canvas,
    container,
    assets: new AssetManager(createAssetLoaders(), `${import.meta.env.BASE_URL}assets/`),
    scheduler: {
      request: (callback) => window.requestAnimationFrame(callback),
      cancel: (handle) => {
        window.cancelAnimationFrame(handle);
      },
    },
    input,
    debugPanel: debug ? new DebugPanel(document.body) : undefined,
    createRenderer,
    createScene: (assets) => new Scene(assets, { debug, onHud: hud.setHud, progress }),
    onStatus: store.setStatus,
  });

  const reload = (): void => {
    window.location.reload();
  };
  const app = createElement(App, {
    status: store,
    controls: input.controls,
    hud,
    progress,
    onPause: () => {
      game.pause();
    },
    onRespawn: () => {
      game.respawnPlayer();
    },
    onWear: (id) => {
      progress.wear(id);
    },
    onErase: () => {
      progress.reset();
      game.restart();
    },
    onResume: () => {
      game.resume();
    },
    onRetry: () => void game.start(),
    onReload: reload,
  });
  createRoot(uiRoot).render(
    createElement(StrictMode, null, createElement(ErrorBoundary, { onReload: reload }, app)),
  );

  void game.start();
}

/** The browser's storage; null where the page may not use it, e.g. with all site data blocked. */
function openStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function requireElement<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`index.html is missing ${selector}`);
  return element;
}
