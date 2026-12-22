import { createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AssetManager } from '../game/assets/AssetManager';
import { createAssetLoaders } from '../game/assets/createAssetLoaders';
import { DebugPanel } from '../game/debug/DebugPanel';
import { Game } from '../game/Game';
import { InputManager } from '../game/input/InputManager';
import { createRenderer } from '../game/rendering/createRenderer';
import { PracticeScene } from '../scenes/PracticeScene';
import { App } from '../ui/App';
import { ErrorBoundary } from '../ui/components/ErrorBoundary';
import { createGameStore } from './gameStore';

/** Composition root: wires the game, the store and the UI together and starts booting. */
export function bootstrap(): void {
  const container = requireElement('#game-root', HTMLElement);
  const canvas = requireElement('#game-canvas', HTMLCanvasElement);
  const uiRoot = requireElement('#ui-root', HTMLElement);

  const store = createGameStore();
  const input = new InputManager(canvas);
  const debug = new URLSearchParams(window.location.search).has('debug');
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
    createScene: (assets) => new PracticeScene(assets),
    onStatus: store.setStatus,
  });

  const reload = (): void => {
    window.location.reload();
  };
  const app = createElement(App, {
    status: store,
    controls: input.controls,
    onPause: () => {
      game.pause();
    },
    onRespawn: () => {
      game.respawnPlayer();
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

function requireElement<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`index.html is missing ${selector}`);
  return element;
}
