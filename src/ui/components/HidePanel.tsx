import type { HideBoard } from '../../game/GameplayHud';
import { fill, strings } from '../strings';

const text = strings.play.hiding;
/** So many find room in the list, along with a line for all the others. */
const MOST = 7;

function leading(roster: HideBoard['roster']): HideBoard['roster'] {
  const best = [...roster].sort((one, two) => two.points - one.points);
  return [...best.filter(({ me }) => me), ...best.filter(({ me }) => !me)].slice(0, MOST - 1);
}

/** How it stands in a game of trốn tìm: the time that is left, and who hides, seeks or is found. */
export function HidePanel({ board }: { readonly board: HideBoard }) {
  const { phase, seconds, roster } = board;
  // In xóm chung sixteen can play: then the player and whoever has the most points are listed.
  const shown = roster.length <= MOST ? roster : leading(roster);
  const left = roster.length - shown.length;
  return (
    <aside className={`hiding hiding--${phase}`} aria-label={text.label}>
      <p className={seconds <= 10 ? 'hiding__time hiding__time--short' : 'hiding__time'}>
        <span>{text.phases[phase]}</span>
        <strong>{fill(text.seconds, { seconds })}</strong>
      </p>
      <ul className="hiding__roster">
        {shown.map(({ who, name, role, points, me }) => (
          <li key={who} className={me ? `hiding__one hiding__one--me` : 'hiding__one'}>
            <span className={`hiding__role hiding__role--${role}`}>{text.roles[role]}</span>
            <span className="hiding__name">{name === '' ? text.me : name}</span>
            <span className="hiding__points" aria-label={fill(text.points, { points })}>
              {points}
            </span>
          </li>
        ))}
        {left > 0 && <li className="hiding__more">{fill(text.more, { count: left })}</li>}
      </ul>
    </aside>
  );
}

/**
 * Whoever counts has their face to the pillar, and sees nothing but their own hands: only what
 * they say aloud is shown, in fives as children count.
 */
export function CountCurtain({ count }: { readonly count: number }) {
  const { counts, ready } = text;
  const said = counts.slice(0, Math.max(Math.round(count / 5), 1));
  return (
    <div className="count-curtain">
      <p className="count-curtain__said" aria-live="off">
        {/* Said anew, so that each number pops up. */}
        <span key={said.length}>{said.at(-1)}…</span>
      </p>
      <p className="count-curtain__before" aria-hidden="true">
        {said.slice(-4, -1).join('… ')}
      </p>
      <p className="count-curtain__hint">{ready}</p>
    </div>
  );
}
