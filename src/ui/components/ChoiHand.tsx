import { CHOI_CARDS, suitOf, type ChoiCard } from '../../data/choi';
import type { ChoiView } from '../../game/GameplayHud';
import { fill, strings } from '../strings';
import { ChoiCardPicture } from './ChoiCardPicture';

const text = strings.play.games.choi;

/** The outline of a thẻ bài chòi: a head like that of a paddle, and the stick one holds it by. */
const PADDLE =
  'M14 2H66C74 2 78 6 78 14V110C78 123 66 126 57 132C52 136 51 139 51 144V166H29V144' +
  'C29 139 28 136 23 132C14 126 2 123 2 110V14C2 6 6 2 14 2Z';

/** What is longer than this gets smaller letters, or its second word would be cut off. */
const SHORT_NAME = 6;

interface ChoiHandProps {
  readonly choi: ChoiView;
}

/** The player's three cards of bamboo, side by side as one holds them; with a flag, once called. */
export function ChoiHand({ choi }: ChoiHandProps) {
  const { hand, barred, card: called, named, struck } = choi;
  return (
    <div className={`choi-hand${barred ? ' choi-hand--barred' : ''}`}>
      {barred && <p className="choi-hand__note">{text.barred}</p>}
      <ul className="choi-hand__cards" aria-label={text.hand}>
        {hand.map(({ card, flag }) => {
          // Only once its name has been said: before that it is for the player to find out.
          const isCalled = named && card === called && !flag && !barred && struck === null;
          return (
            <li key={card}>
              <BambooCard card={card} flag={flag} called={isCalled} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface BambooCardProps {
  readonly card: ChoiCard;
  readonly flag: boolean;
  readonly called: boolean;
}

function BambooCard({ card, flag, called }: BambooCardProps) {
  const { name } = text.cards[card];
  const suit = suitOf(CHOI_CARDS.indexOf(card));
  return (
    <span
      className={`choi-card choi-card--${suit}${flag ? ' choi-card--flagged' : ''}${called ? ' choi-card--called' : ''}`}
      role="img"
      aria-label={fill(flag ? text.flagged : text.held, { name })}
    >
      <svg className="choi-card__wood" viewBox="0 0 80 162" aria-hidden="true">
        <path className="choi-card__paddle" d={PADDLE} />
        <path className="choi-card__grain" d="M36 140V166M44 140V166M29 150H51M29 154H51" />
      </svg>
      <span className="choi-card__paper" aria-hidden="true">
        <ChoiCardPicture card={card} />
        <span
          className={`choi-card__name${name.length > SHORT_NAME ? ' choi-card__name--long' : ''}`}
        >
          {name}
        </span>
      </span>
      {flag && (
        <svg className="choi-card__flag" viewBox="0 0 40 44" aria-hidden="true">
          <path className="choi-card__pole" d="M8 3V42" />
          <path
            className="choi-card__cloth"
            d="M9 5C17 1 24 9 37 6L30 14L37 23C25 25 18 17 9 22Z"
          />
        </svg>
      )}
    </span>
  );
}
