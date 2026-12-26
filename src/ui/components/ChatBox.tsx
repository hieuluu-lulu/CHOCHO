import { useEffect, useRef, useState, type KeyboardEvent, type SyntheticEvent } from 'react';
import { SAYING_LENGTH } from '../../../shared/saying';
import type { CompanySource } from '../../app/gameStore';
import { useCompany } from '../hooks/useGameStatus';
import { fill, strings } from '../strings';
import { Keys } from './Keys';

const text = strings.together.chat;
/** So many of the last things said are there to read: while playing, and while writing. */
const SHOWN = { playing: 4, writing: 8 } as const;

interface ChatBoxProps {
  readonly source: CompanySource;
  /** Says something to the room. False if it was not said. */
  readonly onSay: (text: string) => boolean;
}

/** Whether a press of Enter belongs to something else on the page. */
function isTaken({ target }: globalThis.KeyboardEvent): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches('input, textarea, select, button, a[href]'))
  );
}

/**
 * Talking to the friends in the room, while playing: the last things that were said, which make
 * room again after a while, and a line to write on that Enter opens and sends. Nothing at all
 * for whoever plays alone.
 */
export function ChatBox({ source, onSay }: ChatBoxProps) {
  const { phase, lines } = useCompany(source);
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState('');
  const [unsent, setUnsent] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const inside = phase === 'together' || phase === 'astray';

  useEffect(() => {
    if (!inside || writing) return;
    const open = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Enter' || event.repeat || isTaken(event)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      setWriting(true);
    };
    window.addEventListener('keydown', open);
    return () => {
      window.removeEventListener('keydown', open);
    };
  }, [inside, writing]);

  useEffect(() => {
    if (writing) input.current?.focus();
  }, [writing]);

  if (!inside) return null;

  const close = (): void => {
    setWriting(false);
    setUnsent(false);
  };
  const send = (event: SyntheticEvent): void => {
    event.preventDefault();
    if (draft.trim() === '') {
      close();
      return;
    }
    if (!onSay(draft)) {
      setUnsent(true);
      return;
    }
    setDraft('');
    close();
  };
  const leave = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    close();
  };
  const shown = lines.slice(writing ? -SHOWN.writing : -SHOWN.playing);

  return (
    <section className={writing ? 'chat chat--writing' : 'chat'} aria-label={text.label}>
      <ol className="chat__lines" role="log">
        {shown.map(({ id, name, text: said, me }) => (
          <li key={id} className={me ? 'chat__line chat__line--me' : 'chat__line'}>
            <b>{fill(text.said, { name })}</b> {said}
          </li>
        ))}
      </ol>
      {writing ? (
        <form className="chat__form" onSubmit={send}>
          <input
            ref={input}
            className="chat__input"
            type="text"
            value={draft}
            maxLength={SAYING_LENGTH}
            placeholder={text.placeholder}
            aria-label={text.label}
            autoComplete="off"
            enterKeyHint="send"
            onChange={(event) => {
              setDraft(event.target.value);
              setUnsent(false);
            }}
            onKeyDown={leave}
            onBlur={close}
          />
          {unsent && (
            <p className="chat__unsent" role="status">
              {text.unsent}
            </p>
          )}
        </form>
      ) : (
        <p className="chat__hint">
          <Keys keys={['Enter']} />
          {text.hint}
        </p>
      )}
    </section>
  );
}
