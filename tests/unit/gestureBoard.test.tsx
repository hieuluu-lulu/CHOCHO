// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GESTURE_SHEETS, GESTURES } from '../../src/data/emotes';
import type { VirtualControls } from '../../src/game/input/VirtualControls';
import { GestureBoard } from '../../src/ui/components/GestureBoard';
import { stringsOf } from '../../src/ui/strings';

let root: Root;
let host: HTMLElement;
const emote = vi.fn<VirtualControls['emote']>();
const controls = { emote } as unknown as VirtualControls;

function show(touch = false): void {
  act(() => {
    root.render(<GestureBoard controls={controls} touch={touch} />);
  });
}

/** Presses a key; whether the game would have heard of it as well. */
function press(code: string, on: EventTarget = window): boolean {
  const event = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true });
  act(() => {
    on.dispatchEvent(event);
  });
  return !event.defaultPrevented;
}

const board = (): Element | null => host.querySelector('.gestures');

describe('the board of gestures', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    emote.mockReset();
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it('opens with G, and takes the number of a sheet and of a gesture', () => {
    show();
    expect(board()).toBeNull();
    // While it is away the numbers are the game's own.
    expect(press('Digit2')).toBe(true);
    expect(press('KeyG')).toBe(false);
    expect(host.querySelectorAll('.gestures__sheet button')).toHaveLength(GESTURES.length);
    expect(press('Digit2')).toBe(false);
    expect(host.querySelector('[data-chosen="true"] h2')?.textContent).toContain(
      stringsOf('vi').gestures.sheets.mood,
    );
    expect(emote).not.toHaveBeenCalled();
    press('Digit4');
    expect(emote.mock.calls).toEqual([[GESTURE_SHEETS[1].gestures[3]]]);
    expect(board()).toBeNull();
  });

  it('goes away with G, and by a number that nothing hangs on', () => {
    show();
    press('KeyG');
    press('KeyG');
    expect(board()).toBeNull();
    press('KeyG');
    press('Digit9');
    expect(host.querySelector('[data-chosen="true"]')).toBeNull();
    press('Digit4');
    press('Digit9');
    expect(emote).not.toHaveBeenCalled();
    expect(board()).toBeNull();
  });

  it('keeps out of what is being written', () => {
    show();
    const line = host.appendChild(document.createElement('input'));
    expect(press('KeyG', line)).toBe(true);
    expect(board()).toBeNull();
  });

  it('has a button where there are no keys', () => {
    show(true);
    act(() => {
      host.querySelector<HTMLButtonElement>('.gestures__open')?.click();
    });
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.gestures__sheet button')];
    const names = stringsOf('vi').gestures.names;
    expect(buttons.map(({ textContent }) => textContent)).toEqual(GESTURES.map((id) => names[id]));
    act(() => {
      buttons[0]?.click();
    });
    expect(emote.mock.calls).toEqual([[GESTURES[0]]]);
    expect(board()).toBeNull();
  });
});
