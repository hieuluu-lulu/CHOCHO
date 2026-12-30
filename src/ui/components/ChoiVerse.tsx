import { Fragment } from 'react';
import type { ChoiView, SungVerse } from '../../game/GameplayHud';
import { fill, strings } from '../strings';
import { ChoiCardPicture } from './ChoiCardPicture';

const text = strings.play.games.choi;
/** The words of the cards, by their names. */
const { cards } = text;

interface ChoiVerseProps {
  /** Null while no card is called: then the rules of the game stand here. */
  readonly verse: SungVerse | null;
  readonly struck?: ChoiView['struck'];
  /** For whoever only stands by: smaller, and lower down. */
  readonly aside?: boolean;
}

/**
 * What anh Hiệu sings, on a strip of paper: line by line, and then what the card is called, which
 * shows its face with that. It has its full size from the beginning, so that nothing moves when
 * another line comes, and each of them is read out once.
 */
export function ChoiVerse({ verse, struck = null, aside = false }: ChoiVerseProps) {
  const card = verse?.card ?? null;
  const sung = verse?.sung ?? 0;
  const named = verse?.named === true;
  const lines = card === null ? text.rules : cards[card].verse;
  return (
    <section
      className={`choi-verse${card === null ? ' choi-verse--rules' : ''}${aside ? ' choi-verse--aside' : ''}`}
      aria-label={text.calling}
    >
      <div className="choi-verse__paper">
        {card !== null && (
          <span className={`choi-verse__card${named ? ' choi-verse__card--named' : ''}`}>
            {named ? <ChoiCardPicture card={card} /> : <span aria-hidden="true">?</span>}
          </span>
        )}
        <p className="choi-verse__lines" aria-live="polite">
          {lines.map((words, index) =>
            card === null || index < sung ? (
              <span key={`${card ?? 'rules'}-${String(index)}`} className="choi-verse__line">
                {card === null ? <Sentences of={words} /> : words}
              </span>
            ) : null,
          )}
        </p>
      </div>
      {/* It hangs from the strip, and takes no room before it is there. */}
      <p className="choi-verse__after" aria-live="polite">
        {card !== null && named && (
          <strong key={card} className="choi-verse__name">
            {fill(text.named, { name: cards[card].name })}
          </strong>
        )}
        {struck && (
          <span className={`choi-verse__struck${struck.me ? ' choi-verse__struck--me' : ''}`}>
            {struck.me ? text.struck.me : fill(text.struck.other, { name: struck.name })}
            {struck.early && <small>{text.struck.early}</small>}
          </span>
        )}
      </p>
    </section>
  );
}

/** Words that may only be broken between two sentences, as long as there is room for one of them. */
function Sentences({ of }: { readonly of: string }) {
  const sentences = of.match(/[^.!?]+[.!?]/g) ?? [of];
  return sentences.map((sentence) => (
    <Fragment key={sentence}>
      <span className="choi-verse__sentence">{sentence.trim()}</span>{' '}
    </Fragment>
  ));
}
