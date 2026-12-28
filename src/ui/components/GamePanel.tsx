import type { GameBoard } from '../../game/GameplayHud';
import { fill, strings } from '../strings';

const text = strings.play.games;
/** So many find room in the list, along with a line for all the others. */
const MOST = 7;

type Names = Readonly<Record<string, string>>;
const nameOf = (names: Names, key: string): string => names[key] ?? '';

function leading(roster: GameBoard['roster']): GameBoard['roster'] {
  const best = [...roster].sort((one, two) => two.points - one.points);
  return [...best.filter(({ me }) => me), ...best.filter(({ me }) => !me)].slice(0, MOST - 1);
}

/** How a game stands that is played together: the time that is left, and who does what in it. */
export function GamePanel({ board }: { readonly board: GameBoard }) {
  const { game, phase, seconds, roster } = board;
  const { label, phases, roles } = text[game];
  // In xóm chung sixteen can play: then the player and whoever has the most points are listed.
  const shown = roster.length <= MOST ? roster : leading(roster);
  const left = roster.length - shown.length;
  return (
    <aside className={`game-panel game-panel--${phase}`} aria-label={label}>
      <p className={`game-panel__time${seconds <= 10 ? ' game-panel__time--short' : ''}`}>
        <span>{nameOf(phases, phase)}</span>
        <strong>{fill(text.seconds, { seconds })}</strong>
      </p>
      <ul className="game-panel__roster">
        {shown.map(({ who, name, role, points, me }) => (
          <li key={who} className={`game-panel__one${me ? ' game-panel__one--me' : ''}`}>
            <span className={`game-panel__role game-panel__role--${role}`}>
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
  if (blind === null || game === 'tug') return null;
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
