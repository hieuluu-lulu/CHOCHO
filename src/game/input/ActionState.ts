import type { HeldAction, PressAction } from '../../data/controlsConfig';
import type { EmoteId } from '../../data/emotes';
import type { PlayerActions } from './PlayerActions';
import type { VirtualControls } from './VirtualControls';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/**
 * Merges every input device into one action state. Adapters write to it whenever events arrive; the
 * simulation drains it once per step, so presses are neither lost nor repeated at any frame rate.
 */
export class ActionState implements VirtualControls {
  /** Physical source (e.g. a key code) to the action it holds down. */
  readonly #held = new Map<string, HeldAction>();
  readonly #pressed = new Set<PressAction>();
  readonly #actions: Mutable<PlayerActions> = {
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
    sprint: false,
    jumpPressed: false,
    interactPressed: false,
    throwPressed: false,
    skipPressed: false,
    resetPressed: false,
    pausePressed: false,
    photoPressed: false,
    emote: null,
  };
  #emote: EmoteId | null = null;
  #stickX = 0;
  #stickY = 0;
  #stickSprint = false;
  #lookX = 0;
  #lookY = 0;
  #enabled = false;

  get enabled(): boolean {
    return this.#enabled;
  }

  /** While disabled all input is ignored. Either way the state starts out neutral. */
  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
    this.#stickSprint = false;
    this.clear();
  }

  hold(source: string, action: HeldAction): void {
    if (this.#enabled) this.#held.set(source, action);
  }

  release(source: string): void {
    this.#held.delete(source);
  }

  press(action: PressAction): void {
    if (this.#enabled) this.#pressed.add(action);
  }

  /** The last one asked for before a step counts. */
  emote(id: EmoteId): void {
    if (this.#enabled) this.#emote = id;
  }

  addLook(x: number, y: number): void {
    if (!this.#enabled) return;
    this.#lookX += x;
    this.#lookY += y;
  }

  setStick(x: number, y: number): void {
    if (!this.#enabled) return;
    this.#stickX = x;
    this.#stickY = y;
  }

  setSprint(active: boolean): void {
    if (this.#enabled) this.#stickSprint = active;
  }

  /**
   * Drops everything that waits for a release event which may never come, e.g. after losing focus.
   * The on-screen sprint toggle is not such a state and survives.
   */
  clear(): void {
    this.#held.clear();
    this.#pressed.clear();
    this.#emote = null;
    this.#stickX = 0;
    this.#stickY = 0;
    this.#lookX = 0;
    this.#lookY = 0;
  }

  /** Returns the input for one step and consumes presses and look motion. The object is reused. */
  consume(): PlayerActions {
    let forward = 0;
    let back = 0;
    let left = 0;
    let right = 0;
    let sprint = this.#stickSprint;
    // Two keys for the same direction count once; opposite directions cancel out.
    for (const action of this.#held.values()) {
      if (action === 'forward') forward = 1;
      else if (action === 'back') back = 1;
      else if (action === 'left') left = 1;
      else if (action === 'right') right = 1;
      else sprint = true;
    }
    const x = this.#stickX + right - left;
    const y = this.#stickY + forward - back;
    // Diagonals must not be faster, but a gently pushed stick stays gentle.
    const scale = 1 / Math.max(Math.hypot(x, y), 1);

    const actions = this.#actions;
    actions.moveX = x * scale;
    actions.moveY = y * scale;
    actions.sprint = sprint;
    actions.lookX = this.#lookX;
    actions.lookY = this.#lookY;
    actions.jumpPressed = this.#pressed.has('jump');
    actions.interactPressed = this.#pressed.has('interact');
    actions.throwPressed = this.#pressed.has('throw');
    actions.skipPressed = this.#pressed.has('skip');
    actions.resetPressed = this.#pressed.has('reset');
    actions.pausePressed = this.#pressed.has('pause');
    actions.photoPressed = this.#pressed.has('photo');
    actions.emote = this.#emote;
    this.#emote = null;

    this.#lookX = 0;
    this.#lookY = 0;
    this.#pressed.clear();
    return actions;
  }
}
