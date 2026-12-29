import type { EmoteId } from '../../data/emotes';

/** What on-screen controls may do. This is the only input surface the UI layer sees. */
export interface VirtualControls {
  /** Joystick deflection inside the unit circle; `y` is forward. */
  setStick(x: number, y: number): void;
  setSprint(active: boolean): void;
  /** A gesture for others to see. */
  emote(id: EmoteId): void;
  press(action: 'jump' | 'interact' | 'throw' | 'skip' | 'reset' | 'photo'): void;
}
