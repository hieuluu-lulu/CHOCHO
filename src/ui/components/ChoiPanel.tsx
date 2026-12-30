import { HAND_SIZE } from '../../../shared/baiChoi';
import type { ChoiView, GameBoard } from '../../game/GameplayHud';
import { fill, strings } from '../strings';
import { ChoiHand } from './ChoiHand';
import { ChoiVerse } from './ChoiVerse';

const text = strings.play.games;
const copy = text.choi;
type Row = GameBoard['roster'][number];

interface ChoiPanelProps {
  readonly board: GameBoard;
  readonly choi: ChoiView;
}

/**
 * Bài chòi: what anh Hiệu sings, above; the player's three cards, below; and at the side how long
 * it is until the next one, with the flags on every hut.
 */
export function ChoiPanel({ board, choi }: ChoiPanelProps) {
  const { phase, seconds, roster } = board;
  const { card, sung, named, struck, hand } = choi;
  const gathers = phase === 'gather';
  return (
    <>
      <aside className={`game-panel game-panel--${phase} choi-panel`} aria-label={copy.label}>
        <p
          className={`game-panel__time${gathers && seconds <= 10 ? ' game-panel__time--short' : ''}`}
        >
          <span>{copy.phases[phase as keyof typeof copy.phases]}</span>
          <strong>{fill(text.seconds, { seconds })}</strong>
        </p>
        {gathers ? <Waiting roster={roster} /> : <Huts roster={roster} struck={struck} />}
      </aside>
      <ChoiVerse verse={gathers || card === null ? null : { card, sung, named }} struck={struck} />
      {hand.length > 0 && <ChoiHand choi={choi} />}
    </>
  );
}

/** Who plays the next round, and how many points everybody has from the last ones. */
function Waiting({ roster }: { readonly roster: readonly Row[] }) {
  return (
    <ul className="game-panel__roster">
      {roster.map(({ who, name, role, points, me }) => (
        <li key={who} className={`game-panel__one${me ? ' game-panel__one--me' : ''}`}>
          <span className={`game-panel__role game-panel__role--${role}`}>
            {copy.roles[role as keyof typeof copy.roles]}
          </span>
          <span className="game-panel__name">{name === '' ? text.me : name}</span>
          <span className="game-panel__points" aria-label={fill(text.points, { points })}>
            {points}
          </span>
        </li>
      ))}
    </ul>
  );
}

interface HutsProps {
  readonly roster: readonly Row[];
  readonly struck: ChoiView['struck'];
}

/** The huts, each with who sits in it and three places for flags; the player's own comes first. */
function Huts({ roster, struck }: HutsProps) {
  const hit =
    struck && roster.find(({ me, name }) => (struck.me ? me : !me && name === struck.name));
  const rows = [...roster.filter(({ me }) => me), ...roster.filter(({ me }) => !me)];
  return (
    <ul className="choi-huts">
      {rows.map((row) => {
        const { who, name, role, flags = 0, me } = row;
        const plays = role === 'plays';
        return (
          <li
            key={who}
            className={
              `choi-hut${me ? ' choi-hut--me' : ''}${row === hit ? ' choi-hut--struck' : ''}` +
              // One more, and it is won: that is what everybody keeps an eye on.
              (flags === HAND_SIZE - 1 ? ' choi-hut--close' : '')
            }
          >
            <span className="choi-hut__name">{name === '' ? text.me : name}</span>
            {plays ? (
              <span
                className="choi-hut__flags"
                role="img"
                aria-label={fill(copy.flags, { count: flags })}
              >
                {Array.from({ length: HAND_SIZE }, (_, at) => (
                  <i key={at} data-on={at < flags} />
                ))}
              </span>
            ) : (
              <span className="choi-hut__waits">{copy.roles.waits}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
