import type { BikesView, GameBoard } from '../../game/GameplayHud';
import { raceTime } from '../raceTime';
import { fill, strings } from '../strings';

const text = strings.play.games;
const copy = text.bikes;
/** So many find room in the list, along with a line for all the others. */
const MOST = 8;

interface BikesPanelProps {
  readonly board: GameBoard;
  readonly bikes: BikesView;
}

/**
 * Đua xe đạp: which course it is and what one's record there is; then who rides, and in which
 * place and time everybody has come in.
 */
export function BikesPanel({ board, bikes }: BikesPanelProps) {
  const { phase, seconds, roster } = board;
  const { course, best, closing, finish, order, record } = bikes;
  const placed = new Set(finish.map(({ who }) => who));
  // Whoever is still on the way, as they ride behind each other just now. The order is a moment
  // older than the finish, so those who have come in since are taken out of it.
  const riding = order.filter((who) => !placed.has(who));
  const rank = (who: number): number => {
    const at = riding.indexOf(who);
    return at < 0 ? Infinity : at;
  };
  const others = roster
    .filter(({ who }) => !placed.has(who))
    .sort((one, other) => (riding.length === 0 ? 0 : rank(one.who) - rank(other.who) || 0));
  const shown = others.slice(0, Math.max(MOST - finish.length, 0));
  const left = others.length - shown.length;
  // Until somebody is home there is no hurry, and nothing to be counted down.
  const ticks = phase !== 'race' || closing;
  return (
    <aside className={`game-panel game-panel--${phase} bikes-panel`} aria-label={copy.label}>
      <p className={`game-panel__time${ticks && seconds <= 10 ? ' game-panel__time--short' : ''}`}>
        <span>{ticks ? copy.phases[phase as keyof typeof copy.phases] : copy.courses[course]}</span>
        {ticks && <strong>{fill(text.seconds, { seconds })}</strong>}
      </p>
      {phase === 'gather' && (
        <p className="bikes-panel__course">
          <strong>{copy.courses[course]}</strong>
          <span>{copy.lengths[course]}</span>
          <span>{best === null ? copy.noBest : fill(copy.best, { time: raceTime(best) })}</span>
        </p>
      )}
      <ol className="game-panel__roster">
        {finish.map(({ who, name, me, place, time }) => (
          <li key={who} className={`game-panel__one${me ? ' game-panel__one--me' : ''}`}>
            <span className={`bikes-panel__place bikes-panel__place--${String(place)}`}>
              {place}
            </span>
            <span className="game-panel__name">{name === '' ? text.me : name}</span>
            <span className="game-panel__points">
              {time === null ? copy.unfinished : raceTime(time)}
            </span>
          </li>
        ))}
        {shown.map(({ who, name, role, me }) => (
          <li key={who} className={`game-panel__one${me ? ' game-panel__one--me' : ''}`}>
            <span className="bikes-panel__place">
              {rank(who) === Infinity ? '–' : finish.length + rank(who) + 1}
            </span>
            <span className="game-panel__name">{name === '' ? text.me : name}</span>
            <span className="bikes-panel__role">{copy.roles[role as keyof typeof copy.roles]}</span>
          </li>
        ))}
        {left > 0 && <li className="game-panel__more">{fill(text.more, { count: left })}</li>}
      </ol>
      {record && <p className="bikes-panel__record">{copy.record}</p>}
    </aside>
  );
}
