/** What on-screen controls may do. This is the only input surface the UI layer sees. */
export interface VirtualControls {
  /** Joystick deflection inside the unit circle; `y` is forward. */
  setStick(x: number, y: number): void;
  setSprint(active: boolean): void;
  press(action: 'jump' | 'interact' | 'throw' | 'skip'): void;
}
