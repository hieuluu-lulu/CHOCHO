import { CONTROLS_CONFIG } from '../../data/controlsConfig';
import { capturePointer } from '../../utils/capturePointer';
import type { ActionState } from './ActionState';

/**
 * Turns pointer motion on the canvas into camera look. Touch and pen drag. The mouse is captured on
 * click; where capture is unavailable or refused, holding the button and dragging does the same.
 */
export class PointerLook {
  readonly #canvas: HTMLCanvasElement;
  readonly #state: ActionState;
  /** The one pointer that currently drags the camera; further ones are ignored. */
  #dragId: number | null = null;
  #lastX = 0;
  #lastY = 0;
  #locked = false;
  #relock = false;
  /** How fast the camera turns, against what the game was tuned for; and which way is up. */
  #sensitivity = 1;
  #vertical = 1;

  constructor(canvas: HTMLCanvasElement, state: ActionState, signal: AbortSignal) {
    this.#canvas = canvas;
    this.#state = state;
    const endDrag = (event: PointerEvent): void => {
      if (event.pointerId === this.#dragId) this.#dragId = null;
    };
    canvas.addEventListener('pointerdown', this.#startDrag, { signal });
    canvas.addEventListener('pointermove', this.#drag, { signal });
    canvas.addEventListener('pointerup', endDrag, { signal });
    canvas.addEventListener('pointercancel', endDrag, { signal });
    canvas.addEventListener('lostpointercapture', endDrag, { signal });
    canvas.addEventListener('mousemove', this.#moveLocked, { signal });
    // A context menu swallows the release event and would leave the drag hanging.
    canvas.addEventListener(
      'contextmenu',
      (event) => {
        event.preventDefault();
      },
      { signal },
    );
    document.addEventListener('pointerlockchange', this.#syncLock, { signal });
  }

  /** Sets how fast the camera turns, as a factor, and whether pushing up looks down. */
  configure(sensitivity: number, invertY: boolean): void {
    this.#sensitivity = sensitivity;
    this.#vertical = invertY ? -1 : 1;
  }

  /** Lets go of the mouse, remembering whether to take it back in {@link recapture}. */
  release(): void {
    this.#dragId = null;
    if (!this.#locked) return;
    this.#relock = true;
    document.exitPointerLock();
  }

  /** Captures the mouse again if it was captured before. Needs to run inside a user gesture. */
  recapture(): void {
    if (this.#relock) void this.#requestLock();
    this.#relock = false;
  }

  cancelDrag(): void {
    this.#dragId = null;
  }

  readonly #startDrag = (event: PointerEvent): void => {
    if (!this.#state.enabled || this.#dragId !== null || event.button !== 0) return;
    this.#dragId = event.pointerId;
    this.#lastX = event.clientX;
    this.#lastY = event.clientY;
    capturePointer(this.#canvas, event.pointerId);
    if (event.pointerType === 'mouse') void this.#requestLock();
  };

  readonly #drag = (event: PointerEvent): void => {
    if (this.#locked || event.pointerId !== this.#dragId) return;
    const { mouse, touch } = CONTROLS_CONFIG.look;
    const scale = (event.pointerType === 'mouse' ? mouse : touch) * this.#sensitivity;
    this.#state.addLook(
      (event.clientX - this.#lastX) * scale,
      (event.clientY - this.#lastY) * scale * this.#vertical,
    );
    this.#lastX = event.clientX;
    this.#lastY = event.clientY;
  };

  readonly #moveLocked = (event: MouseEvent): void => {
    if (!this.#locked) return;
    const scale = CONTROLS_CONFIG.look.mouse * this.#sensitivity;
    this.#state.addLook(event.movementX * scale, event.movementY * scale * this.#vertical);
  };

  readonly #syncLock = (): void => {
    const wasLocked = this.#locked;
    this.#locked = document.pointerLockElement === this.#canvas;
    // Granted too late: the game was paused in the meantime and the player needs the cursor.
    if (this.#locked && !this.#state.enabled) this.release();
    // The browser takes the Escape press that ends a capture, so losing it is the pause request.
    if (wasLocked && !this.#locked && this.#state.enabled) {
      this.#relock = true;
      this.#state.press('pause');
    }
  };

  async #requestLock(): Promise<void> {
    try {
      // Older browsers return undefined instead of a promise and report through events only.
      await this.#canvas.requestPointerLock();
    } catch {
      // Refused, e.g. right after Escape. Dragging still works and the next click tries again.
    }
  }
}
