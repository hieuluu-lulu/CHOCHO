import { useEffect } from 'react';
import { Icon } from '../components/Icon';
import { Keys } from '../components/Keys';
import { fill, strings } from '../strings';
import { usePhotos } from './PhotosContext';

const text = strings.photo.news;
const OPENS = 'KeyV';
/** Then it is put into the journal by itself, in milliseconds. */
const STAYS = 14_000;

const isWriting = ({ target }: KeyboardEvent): boolean =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

/**
 * A friend has taken a photo with the player on it: a small print in the corner, which a key or a
 * press opens. It gets in nobody's way, and is gone after a while.
 */
export function PhotoNews({ touch }: { readonly touch: boolean }) {
  const { album, onOpen, onDismiss } = usePhotos();
  const card = album.cards.find(({ id }) => id === album.news) ?? null;
  const id = card?.id ?? null;

  useEffect(() => {
    if (id === null) return;
    const timer = window.setTimeout(onDismiss, STAYS);
    const press = (event: KeyboardEvent): void => {
      if (event.code !== OPENS || event.repeat || isWriting(event)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      onOpen(id);
    };
    window.addEventListener('keydown', press);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', press);
    };
  }, [id, onOpen, onDismiss]);

  return (
    <div className="photo-news" role="status">
      {card?.print && (
        <div className="photo-news__card">
          <button
            type="button"
            className="photo-news__open"
            onClick={() => {
              onOpen(card.id);
            }}
          >
            <img src={card.print.url} alt="" />
            <span>
              {fill(text.line, { name: card.by ?? '' })}
              <strong>
                {!touch && <Keys keys={['V']} />}
                {text.open}
              </strong>
            </span>
          </button>
          <button
            type="button"
            className="photo-news__dismiss"
            aria-label={text.dismiss}
            onClick={onDismiss}
          >
            <Icon name="cross" />
          </button>
        </div>
      )}
    </div>
  );
}
