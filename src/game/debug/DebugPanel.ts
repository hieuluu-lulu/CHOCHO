import type { DebugInfo } from '../../scenes/GameScene';

const REFRESH_INTERVAL_MS = 100;
const FPS_WINDOW_MS = 1000;

/** Text overlay with live simulation values as JSON. Enabled with `?debug` in the URL. */
export class DebugPanel {
  readonly #element = document.createElement('pre');
  #lastRefresh = -Infinity;
  #windowStart = performance.now();
  #frames = 0;
  #fps = 0;

  constructor(parent: HTMLElement) {
    this.#element.id = 'debug-panel';
    parent.append(this.#element);
  }

  /** Call once per rendered frame. `read` is only invoked when the text is refreshed. */
  frame(read: () => DebugInfo): void {
    const now = performance.now();
    this.#frames += 1;
    if (now - this.#windowStart >= FPS_WINDOW_MS) {
      this.#fps = Math.round((this.#frames * 1000) / (now - this.#windowStart));
      this.#windowStart = now;
      this.#frames = 0;
    }
    if (now - this.#lastRefresh < REFRESH_INTERVAL_MS) return;
    this.#lastRefresh = now;
    this.#element.textContent = JSON.stringify(
      { fps: this.#fps, ...read() },
      (_key, value: unknown) => (typeof value === 'number' ? Number(value.toFixed(3)) : value),
      1,
    );
  }
}
