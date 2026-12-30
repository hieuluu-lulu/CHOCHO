import { useState } from 'react';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { fill, strings } from '../strings';
import type { PhotoCard } from './AlbumView';
import { asPng } from './composePostcard';
import { altOf, fileNameOf } from './postcardWords';

const text = strings.photo.dialog;

interface PhotoDialogProps {
  /** Null if nothing has become of the picture. */
  readonly card: PhotoCard | null;
  /** Back before the camera; without it there is none. */
  readonly onAnother?: (() => void) | undefined;
  readonly onClose: () => void;
  /** What closing leads back to: the game, or the journal. */
  readonly backTo: 'game' | 'journal';
}

/** A postcard to look at, and to take home: saved, copied, or handed to an app of the device. */
export function PhotoDialog({ card, onAnother, onClose, backTo }: PhotoDialogProps) {
  const by = card?.by ?? null;
  const print = card?.print ?? null;
  const title = card === null ? strings.photo.card.village : titleOf(by);
  return (
    <Dialog role="dialog" tone="pause" title={title} wide onEscape={onClose}>
      <div className="photo-dialog">
        {card === null ? (
          <p className="photo-dialog__wait">{text.ruined}</p>
        ) : print === null ? (
          <p className="photo-dialog__wait" role="status">
            {text.developing}
          </p>
        ) : (
          <img className="photo-dialog__card" src={print.url} alt={altOf(card.words)} />
        )}
        <div className="photo-dialog__buttons">
          {card !== null && print !== null && <TakeHome card={card} print={print} />}
          {onAnother && (
            <button
              type="button"
              className="button button--secondary"
              data-sound="confirm"
              onClick={onAnother}
            >
              <Icon name="camera" />
              {text.another}
            </button>
          )}
          <button
            type="button"
            className="button button--secondary"
            data-sound="back"
            onClick={onClose}
            autoFocus
          >
            <Icon name="back" />
            {backTo === 'journal' ? text.back : text.close}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

const titleOf = (by: string | null): string =>
  by === null || by === '' ? text.title : fill(text.titleFrom, { name: by });

interface TakeHomeProps {
  readonly card: PhotoCard;
  readonly print: NonNullable<PhotoCard['print']>;
}

/** The ways out of the browser; those that this one does not know are not offered. */
function TakeHome({ card, print }: TakeHomeProps) {
  const [copied, setCopied] = useState(false);
  const [trouble, setTrouble] = useState('');
  const name = fileNameOf(card.words, card.id);
  const [file] = useState(() => new File([print.blob], name, { type: print.blob.type }));

  const copy = async (): Promise<void> => {
    try {
      // The clipboard waits for the picture itself: asked for later, it would refuse.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': asPng(print.blob) })]);
      setCopied(true);
      setTrouble('');
    } catch {
      setTrouble(text.copyFailed);
    }
  };
  const share = async (): Promise<void> => {
    try {
      await navigator.share({ files: [file], title: card.words.title });
      setTrouble('');
    } catch (error) {
      // Whoever has thought better of it is not told of any trouble.
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        setTrouble(text.shareFailed);
    }
  };
  return (
    <>
      <a className="button" href={print.url} download={name} data-sound="confirm">
        <Icon name="download" />
        {text.save}
      </a>
      {canCopy() && (
        <button type="button" className="button button--secondary" onClick={() => void copy()}>
          <Icon name={copied ? 'check' : 'copy'} />
          <span aria-live="polite">{copied ? text.copied : text.copy}</span>
        </button>
      )}
      {canShare(file) && (
        <button type="button" className="button button--secondary" onClick={() => void share()}>
          <Icon name="share" />
          {text.share}
        </button>
      )}
      <p className="photo-dialog__note" role="status">
        {trouble || text.note}
      </p>
    </>
  );
}

const canCopy = (): boolean =>
  typeof ClipboardItem !== 'undefined' && 'clipboard' in navigator && window.isSecureContext;

function canShare(file: File): boolean {
  return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
}
