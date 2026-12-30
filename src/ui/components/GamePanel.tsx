import type { GameBoard } from '../../game/GameplayHud';
import { fill, strings } from '../strings';
import { BikesPanel } from './BikesPanel';
import { ChoiPanel } from './ChoiPanel';
import { HeistPanel } from './HeistPanel';

const text = strings.play.games;
/** So many find room in the list, along with a line for all the others. */
const MOST = 7;

type Names = Readonly<Record<string, string>>;
const nameOf = (names: Names, key: string): string => names[key] ?? '';

function leading(roster: GameBoard['roster']): GameBoard['roster'] {
  const best = [...roster].sort((one, two) => two.points - one.points);
  return [...best.filter(({ me }) => me), ...best.filter(({ me }) => !me)].slice(0, MOST - 1);
}

/** The goals of the reds and of the blues, each in the colour that they wear. */
function Score({ goals, mine }: NonNullable<GameBoard['score']>) {
  const { teams, score } = text.football;
  const [reds, blues] = goals;
  return (
    <p className="game-panel__score">
      <span className="visually-hidden">
        {fill(score, { reds, blues, team: teams[mine] ?? '' })}
      </span>
      {goals.map((count, side) => (
        <span
          key={teams[side]}
          className={`game-panel__team game-panel__team--${String(side)}${side === mine ? ' game-panel__team--mine' : ''}`}
          aria-hidden="true"
        >
          <span>{teams[side]}</span>
          {/* Said anew, so that a goal pops up. */}
          <strong key={count}>{count}</strong>
        </span>
      ))}
    </p>
  );
}

/** How a game stands that is played together: the time that is left, and who does what in it. */
export function GamePanel({ board }: { readonly board: GameBoard }) {
  if (board.bikes) return <BikesPanel board={board} bikes={board.bikes} />;
  if (board.choi) return <ChoiPanel board={board} choi={board.choi} />;
  if (board.heist) return <HeistPanel board={board} heist={board.heist} />;
  return <RoundPanel board={board} />;
}

function RoundPanel({ board }: { readonly board: GameBoard }) {
  const { game, phase, seconds, roster, score } = board;
  const { label, phases, roles } = text[game];
  // In xóm chung sixteen can play: then the player and whoever has the most points are listed.
  const shown = roster.length <= MOST ? roster : leading(roster);
  const left = roster.length - shown.length;
  return (
    <aside className={`game-panel game-panel--${phase}`} aria-label={label}>
      <p
        className={`game-panel__time${seconds <= 10 && phase !== 'race' ? ' game-panel__time--short' : ''}`}
      >
        <span>{nameOf(phases, phase)}</span>
        {/* A race is over when somebody has won it, and not when the time is up. */}
        {!(game === 'race' && phase === 'race') && (
          <strong>{fill(text.seconds, { seconds })}</strong>
        )}
      </p>
      {score && <Score {...score} />}
      <ul className="game-panel__roster">
        {shown.map(({ who, name, role, points, side, me }) => (
          <li key={who} className={`game-panel__one${me ? ' game-panel__one--me' : ''}`}>
            <span
              className={`game-panel__role game-panel__role--${role}${side === undefined ? '' : ` game-panel__team--${String(side)}`}`}
            >
              {nameOf(roles, role)}
            </span>
            <span className="game-panel__name">{name === '' ? text.me : name}</span>
            <span className="game-panel__points" aria-label={fill(text.points, { points })}>
              {points}
            </span>
          </li>
        ))}
        {left > 0 && <li className="game-panel__more">{fill(text.more, { count: left })}</li>}
      </ul>
    </aside>
  );
}

/**
 * Whoever counts at the pillar, or nods off over the vegetables, sees nothing but the inside of
 * their eyelids: only what they say is shown, one word after the other.
 */
export function EyesShut({ board }: { readonly board: GameBoard }) {
  const { game, blind } = board;
  if (blind === null || !(game === 'hide' || game === 'raid')) return null;
  const { counts, ready } = text[game];
  const said = counts.slice(0, Math.max(Math.round((blind / 100) * counts.length), 1));
  return (
    <div className="count-curtain">
      <p className="count-curtain__said" aria-live="off">
        {/* Said anew, so that each word pops up. */}
        <span key={said.length}>{said.at(-1)}…</span>
      </p>
      <p className="count-curtain__before" aria-hidden="true">
        {said.slice(-4, -1).join('… ')}
      </p>
      <p className="count-curtain__hint">{ready}</p>
    </div>
  );
}
