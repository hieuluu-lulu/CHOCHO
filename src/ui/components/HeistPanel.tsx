import { HEIST_POSTS, type HeistPost } from '../../../shared/sandalHeist';
import type { GameBoard, HeistView } from '../../game/GameplayHud';
import { fill, strings } from '../strings';
import { HeistLure } from './HeistLure';
import { HeistWatch } from './HeistWatch';
import { Icon, type IconName } from './Icon';

const text = strings.play.games;
const copy = text.heist;
type Row = GameBoard['roster'][number];

/** What one is at, by a picture: a fish, an eye, and the prints of somebody on tiptoe. */
export const POST_ICONS: Readonly<Record<HeistPost, IconName>> = {
  lures: 'fish',
  watches: 'eye',
  sneaks: 'footprints',
};
/** In the order in which it has to be done: with nobody at the gate nobody gets in. */
const POSTS = [...HEIST_POSTS].sort(
  (one, other) => Object.keys(POST_ICONS).indexOf(one) - Object.keys(POST_ICONS).indexOf(other),
);
const nameOf = ({ name }: Row): string => (name === '' ? text.me : name);

interface HeistPanelProps {
  readonly board: GameBoard;
  readonly heist: HeistView;
}

/**
 * Lấy lại dép: the time, how many pairs are back in the basket, and who is at which post. Below, for
 * whoever has the fish, how much the dogs want it; for whoever keeps watch, what each of them is
 * up to, and whether there is breath for a whistle.
 */
export function HeistPanel({ board, heist }: HeistPanelProps) {
  const { phase, seconds, roster } = board;
  const { basket, goal, appetite, breath, minds } = heist;
  const plays = phase === 'heist';
  return (
    <>
      <aside className={`game-panel game-panel--${phase} heist-panel`} aria-label={copy.label}>
        <p className={`game-panel__time${seconds <= 10 ? ' game-panel__time--short' : ''}`}>
          <span>{copy.phases[phase as keyof typeof copy.phases]}</span>
          <strong>{fill(text.seconds, { seconds })}</strong>
        </p>
        {phase !== 'gather' && <Basket basket={basket} goal={goal} />}
        {phase === 'gather' ? <Waiting roster={roster} /> : <Posts roster={roster} />}
      </aside>
      {plays && appetite !== null && <HeistLure appetite={appetite} />}
      {plays && breath !== null && <HeistWatch minds={minds} breath={breath} />}
    </>
  );
}

/** A sandal for each pair that has to come back, and those that are back in colour. */
function Basket({ basket, goal }: { readonly basket: number; readonly goal: number }) {
  return (
    <p className="heist-panel__basket">
      <span className="visually-hidden">{fill(copy.basket, { count: basket, total: goal })}</span>
      <span className="heist-panel__pairs" aria-hidden="true">
        {Array.from({ length: Math.max(goal, basket) }, (_, at) => (
          <i key={at} data-back={at < basket}>
            <Icon name="sandal" />
          </i>
        ))}
      </span>
      {/* Said anew, so that every pair pops up. */}
      <strong key={basket} aria-hidden="true">
        {basket}/{goal}
      </strong>
    </p>
  );
}

/** Each post with whoever is at it: a glance says what nobody does. */
function Posts({ roster }: { readonly roster: readonly Row[] }) {
  const waiting = roster.filter(({ role }) => role === 'waits');
  return (
    <ul className="heist-posts">
      {POSTS.map((post) => {
        const there = roster.filter(({ role }) => role === post);
        const mine = there.some(({ me }) => me);
        const names = [...there].sort((one, other) => Number(other.me) - Number(one.me));
        return (
          <li
            key={post}
            className={
              `heist-post heist-post--${post}${mine ? ' heist-post--me' : ''}` +
              (there.length === 0 ? ' heist-post--empty' : '')
            }
          >
            <span className="heist-post__icon">
              <Icon name={POST_ICONS[post]} />
            </span>
            <span className="heist-post__what">{copy.roles[post]}</span>
            <span className="heist-post__who">
              {names.length === 0 ? copy.nobody : names.map(nameOf).join(', ')}
            </span>
          </li>
        );
      })}
      {waiting.length > 0 && (
        <li className="heist-post heist-post--waits">
          <span className="heist-post__what">{copy.roles.waits}</span>
          <span className="heist-post__who">{waiting.map(nameOf).join(', ')}</span>
        </li>
      )}
    </ul>
  );
}

/** Who plays the next round, and how many points everybody has from the last ones. */
function Waiting({ roster }: { readonly roster: readonly Row[] }) {
  return (
    <ul className="game-panel__roster">
      {roster.map((row) => (
        <li key={row.who} className={`game-panel__one${row.me ? ' game-panel__one--me' : ''}`}>
          <span className={`game-panel__role game-panel__role--${row.role}`}>
            {copy.roles[row.role as keyof typeof copy.roles]}
          </span>
          <span className="game-panel__name">{nameOf(row)}</span>
          <span
            className="game-panel__points"
            aria-label={fill(text.points, { points: row.points })}
          >
            {row.points}
          </span>
        </li>
      ))}
    </ul>
  );
}
