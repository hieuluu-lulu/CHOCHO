import { useCallback, useEffect, useState } from 'react';
import { PHRASES } from '../../data/phrases';
import type { CompanySource } from '../../app/gameStore';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { useCompany } from '../hooks/useGameStatus';
import { strings } from '../strings';
import { ChatLines } from './ChatLines';
import { Icon } from './Icon';
import { Keys } from './Keys';

const text = strings.village;
/** So many of the last things said are there to read. */
const SHOWN = 4;
/** The keys of the row over the letters, one for each phrase, as they are pressed and as printed. */
const KEYS = [
  ...['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'],
  ...['Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'Backquote'],
];
const CAPS = '1234567890-=`';

/** Whether there is anybody who says that at this time of the year. */
function isSaid(index: number, festive: boolean): boolean {
  const phrase = PHRASES[index];
  return phrase !== undefined && (festive || !('season' in phrase));
}

interface PhraseBoxProps {
  readonly source: CompanySource;
  readonly controls: VirtualControls;
  readonly touch: boolean;
  /** Whether it is Tết: then there is one more thing to say. */
  readonly festive?: boolean;
  /** Says one of the phrases, by its order in `PHRASES`. False if it was not said. */
  readonly onPhrase: (phrase: number) => boolean;
}

/**
 * Talking to strangers in xóm chung, while playing: the last things that were said, and a sheet of
 * ready-made lines that Enter opens, or a button where there are no keys. A key or a press says
 * one of them, and the player makes the gesture that goes with it.
 */
export function PhraseBox({ source, controls, touch, festive = false, onPhrase }: PhraseBoxProps) {
  const { lines } = useCompany(source);
  const [open, setOpen] = useState(false);

  const say = useCallback(
    (index: number): void => {
      const phrase = isSaid(index, festive) ? PHRASES[index] : undefined;
      if (phrase && onPhrase(index)) controls.emote(phrase.emote);
      setOpen(false);
    },
    [controls, festive, onPhrase],
  );

  useEffect(() => {
    const press = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const index = open ? KEYS.indexOf(event.code) : -1;
      const toggles = event.key === 'Enter' && !(event.target instanceof HTMLButtonElement);
      if (index < 0 && !toggles) return;
      // The same keys make gestures, which this press is not about.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      if (toggles) setOpen(!open);
      else say(index);
    };
    window.addEventListener('keydown', press, { capture: true });
    return () => {
      window.removeEventListener('keydown', press, { capture: true });
    };
  }, [open, say]);

  return (
    <section
      className={touch ? 'chat chat--touch' : 'chat'}
      aria-label={text.talk.label}
      data-open={open}
    >
      <ChatLines lines={lines.slice(-SHOWN)} />
      {open && (
        <div className="phrases" role="group" aria-label={text.talk.label}>
          {PHRASES.map(({ id }, index) =>
            isSaid(index, festive) ? (
              <button
                key={id}
                type="button"
                className="phrases__one"
                onClick={() => {
                  say(index);
                }}
              >
                {!touch && <kbd>{CAPS.charAt(index)}</kbd>}
                {text.phrases[id]}
              </button>
            ) : null,
          )}
        </div>
      )}
      {touch ? (
        <button
          type="button"
          className="chat__talk"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
          }}
        >
          <Icon name="talk" />
          {open ? text.talk.close : text.talk.button}
        </button>
      ) : (
        <p className="chat__hint">
          <Keys keys={['Enter']} />
          {open ? text.talk.close : text.talk.hint}
        </p>
      )}
    </section>
  );
}
