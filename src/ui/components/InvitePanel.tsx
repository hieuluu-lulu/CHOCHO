import { useId, useState } from 'react';
import { isLocalPage, linkToRoom } from '../inviteLink';
import { strings } from '../strings';
import { Icon } from './Icon';

const text = strings.together;

interface InvitePanelProps {
  readonly code: string;
  /** In a single row, where other things matter more. */
  readonly small?: boolean;
}

/** The code of the room, large enough to be read out, and the link that leads friends into it. */
export function InvitePanel({ code, small = false }: InvitePanelProps) {
  const [copy, setCopy] = useState<'none' | 'done' | 'by-hand'>('none');
  const linkId = useId();
  const link = linkToRoom(code, window.location);
  const copyLink = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(link);
      setCopy('done');
    } catch {
      // No clipboard, or none for this page: the link is shown, to be copied by hand.
      setCopy('by-hand');
    }
  };
  return (
    <section className={small ? 'invite invite--small' : 'invite'} aria-label={text.code}>
      <p className="invite__code">
        <span className="visually-hidden">{text.code}: </span>
        {code}
      </p>
      <button
        type="button"
        className="button button--secondary invite__copy"
        onClick={() => void copyLink()}
      >
        <Icon name={copy === 'done' ? 'check' : 'copy'} />
        <span aria-live="polite">{copy === 'done' ? text.copied : text.copy}</span>
      </button>
      {copy === 'by-hand' && (
        <label className="field" htmlFor={linkId}>
          <span className="field__label">{text.copyByHand}</span>
          <input
            id={linkId}
            className="field__input field__input--link"
            readOnly
            value={link}
            autoFocus
            onFocus={(event) => {
              event.target.select();
            }}
          />
        </label>
      )}
      {!small && isLocalPage(window.location) && <p className="invite__note">{text.localOnly}</p>}
    </section>
  );
}
