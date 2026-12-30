import { useCallback, useEffect, useState } from 'react';
import { GESTURE_SHEETS, type GestureId } from '../../data/emotes';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { strings } from '../strings';
import { Icon } from './Icon';

const text = strings.gestures;
const OPENS = 'KeyG';

/** The number that a key of the row over the letters stands for, counted from 0; else -1. */
const numberOf = (code: string): number =>
  code.startsWith('Digit') ? Number(code.slice('Digit'.length)) - 1 : -1;

const isWriting = ({ target }: KeyboardEvent): boolean =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

interface GestureBoardProps {
  readonly controls: VirtualControls;
  readonly touch: boolean;
}

/**
 * The board of everything the player can show off beyond the keys 1 to 6. G opens it, or a button
 * where there are no keys; then two numbers or one press choose, and it is out of the way again.
 */
export function GestureBoard({ controls, touch }: GestureBoardProps) {
  const [open, setOpen] = useState(false);
  /** The sheet whose number has been pressed. */
  const [chosen, setChosen] = useState<number | null>(null);

  const toggle = useCallback((next: boolean): void => {
    setOpen(next);
    setChosen(null);
  }, []);
  const show = useCallback(
    (gesture: GestureId | undefined): void => {
      if (gesture) controls.emote(gesture);
      toggle(false);
    },
    [controls, toggle],
  );

  useEffect(() => {
    const press = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey || isWriting(event)) return;
      const number = open ? numberOf(event.code) : -1;
      if (event.code !== OPENS && number < 0) return;
      // The same numbers are gestures of their own while the board is away.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      if (event.code === OPENS) toggle(!open);
      else if (chosen === null) {
        if (number < GESTURE_SHEETS.length) setChosen(number);
      } else show(GESTURE_SHEETS[chosen]?.gestures[number]);
    };
    window.addEventListener('keydown', press, { capture: true });
    return () => {
      window.removeEventListener('keydown', press, { capture: true });
    };
  }, [open, chosen, show, toggle]);

  return (
    <>
      {touch && (
        <button
          type="button"
          className="gestures__open"
          aria-expanded={open}
          onClick={() => {
            toggle(!open);
          }}
        >
          <Icon name="wave" />
          <span>{open ? text.close : text.open}</span>
        </button>
      )}
      {open && (
        <section
          className={touch ? 'gestures gestures--touch' : 'gestures'}
          aria-label={text.title}
        >
          <div className="gestures__sheets">
            {GESTURE_SHEETS.map(({ id, gestures }, sheet) => (
              <div
                key={id}
                role="group"
                aria-label={text.sheets[id]}
                className="gestures__sheet"
                data-chosen={chosen === sheet}
                data-set-aside={chosen !== null && chosen !== sheet}
              >
                <h2>
                  {!touch && <kbd>{sheet + 1}</kbd>}
                  {text.sheets[id]}
                </h2>
                {gestures.map((gesture: GestureId, index) => (
                  <button
                    key={gesture}
                    type="button"
                    onClick={() => {
                      show(gesture);
                    }}
                  >
                    {!touch && <kbd>{index + 1}</kbd>}
                    {text.names[gesture]}
                  </button>
                ))}
              </div>
            ))}
          </div>
          {!touch && <p className="gestures__hint">{text.hint}</p>}
        </section>
      )}
    </>
  );
}
