import { useId } from 'react';
import { ALBUM_SIZE } from '../../data/photo';
import { fill, strings } from '../strings';
import { altOf } from './postcardWords';
import { usePhotos } from './PhotosContext';

const text = strings.photo.album;

/** The last postcards of this visit, in the journal: a press opens one. */
export function AlbumSection({ onOpen }: { readonly onOpen: (id: number) => void }) {
  const { cards } = usePhotos().album;
  const titleId = useId();
  return (
    <section className="journal__section" aria-labelledby={titleId}>
      <h2 id={titleId}>{text.title}</h2>
      {cards.length === 0 ? (
        <p>{text.empty}</p>
      ) : (
        <>
          <ul className="album">
            {cards.map(({ id, print, words }) => (
              <li key={id}>
                {print === null ? (
                  <p>{strings.photo.dialog.developing}</p>
                ) : (
                  <button
                    type="button"
                    className="album__card"
                    onClick={() => {
                      onOpen(id);
                    }}
                  >
                    <img src={print.url} alt={altOf(words)} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p>{fill(text.note, { count: ALBUM_SIZE })}</p>
        </>
      )}
    </section>
  );
}
