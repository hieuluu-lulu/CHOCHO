import type { HeldAction, KeyBindings, PressAction } from '../../data/controlsConfig';
import type { ActionState } from './ActionState';

/** Feeds keyboard events into `state` until `signal` aborts. */
export function attachKeyboard(
  state: ActionState,
  { held, press, emotes }: KeyBindings,
  signal: AbortSignal,
): void {
  const heldBindings = new Map<string, HeldAction>(Object.entries(held));
  const pressBindings = new Map<string, PressAction>(Object.entries(press));
  const emoteBindings = new Map(Object.entries(emotes));

  window.addEventListener(
    'keydown',
    (event) => {
      if (!state.enabled) return;
      // Whoever types something types it, and does not walk off meanwhile.
      if (isTyping(event)) return;
      // macOS never sends keyup for keys released while Command is down, so let go of everything.
      if (event.metaKey) state.clear();
      // Browser and OS shortcuts are not ours.
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (activatesFocusedButton(event)) return;

      const heldAction = heldBindings.get(event.code);
      const pressAction = pressBindings.get(event.code);
      const emote = emoteBindings.get(event.code);
      if (heldAction) state.hold(event.code, heldAction);
      if (pressAction && !event.repeat) state.press(pressAction);
      if (emote && !event.repeat) state.emote(emote);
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
  // Keys that were down when the typing began are let go: their release may be typed away.
  window.addEventListener(
    'focusin',
    (event) => {
      if (isTyping(event)) state.clear();
    },
    { signal },
  );
}

/** Whether the keys go into a field of text. */
function isTyping({ target }: Event): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

/** Space and Enter belong to a button the user has tabbed to. */
function activatesFocusedButton(event: KeyboardEvent): boolean {
  return (
    (event.code === 'Space' || event.code === 'Enter') && event.target instanceof HTMLButtonElement
  );
}
