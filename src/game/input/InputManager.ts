import { CONTROLS_CONFIG } from '../../data/controlsConfig';
import { ActionState } from './ActionState';
import { attachKeyboard } from './attachKeyboard';
import type { PlayerActions } from './PlayerActions';
import { PointerLook } from './PointerLook';
import type { VirtualControls } from './VirtualControls';

/** What the game needs from input, independent of any device. */
export interface GameInput {
  /** Starts accepting input. Call it from the user gesture that resumes the game, if there is one. */
  enable(): void;
  /** Stops accepting input and drops everything held. */
  disable(): void;
  /** Drains the input for one simulation step. The returned object is reused. */
  consume(): PlayerActions;
  dispose(): void;
}

/** Wires keyboard, mouse, touch and on-screen controls into a single action state. */
export class InputManager implements GameInput {
  readonly #state = new ActionState();
  readonly #cleanup = new AbortController();
  readonly #pointer: PointerLook;

  constructor(canvas: HTMLCanvasElement) {
    const { signal } = this.#cleanup;
    attachKeyboard(this.#state, CONTROLS_CONFIG.keys, signal);
    this.#pointer = new PointerLook(canvas, this.#state, signal);
    // Without focus the release events go elsewhere, so nothing may stay held.
    window.addEventListener(
      'blur',
      () => {
        this.#state.clear();
        this.#pointer.cancelDrag();
      },
      { signal },
    );
  }

  /** Sets how fast the camera turns, as a factor of the default, and whether up looks down. */
  setLook(sensitivity: number, invertY: boolean): void {
    this.#pointer.configure(sensitivity, invertY);
  }

  /** For the HUD's joystick and buttons. */
  get controls(): VirtualControls {
    return this.#state;
  }

  enable(): void {
    if (this.#state.enabled) return;
    this.#state.setEnabled(true);
    this.#pointer.recapture();
  }

  disable(): void {
    this.#state.setEnabled(false);
    this.#pointer.release();
  }

  consume(): PlayerActions {
    return this.#state.consume();
  }

  dispose(): void {
    this.disable();
    this.#cleanup.abort();
  }
}
