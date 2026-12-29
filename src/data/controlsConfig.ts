import type { EmoteId } from './emotes';

/** Actions that last for as long as a key is down. */
export type HeldAction = 'forward' | 'back' | 'left' | 'right' | 'sprint';
/** Actions that fire once per press. */
export type PressAction = 'jump' | 'interact' | 'throw' | 'skip' | 'reset' | 'pause' | 'photo';

/** Keyboard layout by `KeyboardEvent.code`, i.e. by physical key position. */
export interface KeyBindings {
  readonly held: Readonly<Record<string, HeldAction>>;
  readonly press: Readonly<Record<string, PressAction>>;
  /** What the player shows off at the press of a key. */
  readonly emotes: Readonly<Record<string, EmoteId>>;
}

export const CONTROLS_CONFIG = {
  keys: {
    held: {
      KeyW: 'forward',
      ArrowUp: 'forward',
      KeyS: 'back',
      ArrowDown: 'back',
      KeyA: 'left',
      ArrowLeft: 'left',
      KeyD: 'right',
      ArrowRight: 'right',
      ShiftLeft: 'sprint',
      ShiftRight: 'sprint',
    },
    press: {
      Space: 'jump',
      KeyE: 'interact',
      KeyF: 'throw',
      KeyQ: 'skip',
      KeyR: 'reset',
      Escape: 'pause',
      KeyP: 'photo',
    },
    emotes: {
      Digit1: 'wave',
      Digit2: 'clap',
      Digit3: 'cheer',
      Digit4: 'greet',
      Digit5: 'laugh',
      Digit6: 'dance',
    },
  } satisfies KeyBindings,
  /** Camera rotation in radians per CSS pixel of pointer travel. */
  look: { mouse: 0.0024, touch: 0.006 },
  joystick: {
    /** Knob travel from the center, in CSS pixels, that means full speed. */
    radius: 48,
    /** Fraction of the travel that is ignored, so a resting thumb does not drift. */
    deadZone: 0.15,
  },
} as const;
