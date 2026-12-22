import type { HeldAction, KeyBindings, PressAction } from '../../data/controlsConfig';
import type { ActionState } from './ActionState';

/** Feeds keyboard events into `state` until `signal` aborts. */
export function attachKeyboard(
  state: ActionState,
  { held, press }: KeyBindings,
  signal: AbortSignal,
): void {
  const heldBindings = new Map<string, HeldAction>(Object.entries(held));
  const pressBindings = new Map<string, PressAction>(Object.entries(press));

  window.addEventListener(
    'keydown',
    (event) => {
      if (!state.enabled) return;
      // macOS never sends keyup for keys released while Command is down, so let go of everything.
      if (event.metaKey) state.clear();
      // Browser and OS shortcuts are not ours.
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (activatesFocusedButton(event)) return;

      const heldAction = heldBindings.get(event.code);
      const pressAction = pressBindings.get(event.code);
      if (heldAction) state.hold(event.code, heldAction);
      if (pressAction && !event.repeat) state.press(pressAction);
      // Stops Space and the arrow keys from scrolling the page.
      if (heldAction ?? pressAction) event.preventDefault();
    },
    { signal },
  );
  window.addEventListener(
    'keyup',
    (event) => {
      state.release(event.code);
    },
    { signal },
  );
}

/** Space and Enter belong to a button the user has tabbed to. */
function activatesFocusedButton(event: KeyboardEvent): boolean {
  return (
    (event.code === 'Space' || event.code === 'Enter') && event.target instanceof HTMLButtonElement
  );
}
