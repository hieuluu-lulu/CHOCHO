import type { CSSProperties } from 'react';
import { beatLength } from '../../../shared/boatRace';
import type { RaceView } from '../../game/GameplayHud';
import { fill, strings } from '../strings';

const text = strings.play.games.race;
/** From here on, of 100, a stroke was right with the drum, or near enough to it. */
const GREAT = 80;
const GOOD = 45;
/** So small a share of the course is side by side. */
const EVEN = 0.012;

function praise(effort: number | null): keyof typeof text.efforts {
  if (effort === null) return 'none';
  if (effort >= GREAT) return 'great';
  return effort >= GOOD ? 'good' : 'poor';
}

/**
 * Đua ghe: a ring that closes with every beat of the drum, how well the player has rowed, and how
 * far both boats are on their way out to the post and home. The player's own is the lower one.
 */
export function RaceGauge({ race }: { readonly race: RaceView }) {
  const { beat, effort, side, mine, theirs, together } = race;
  const how = praise(effort);
  const lead = mine - theirs;
  const stands = lead > EVEN ? 'ahead' : lead < -EVEN ? 'behind' : 'even';
  const other = side === 0 ? 1 : 0;
  const drum = { '--beat': `${beatLength(beat).toFixed(2)}s` } as CSSProperties;
  return (
    <div className="race-gauge" style={drum}>
      <div className="race-gauge__beat" aria-hidden="true">
        <span key={`ring-${String(beat)}`} className="race-gauge__ring" />
        <span className="race-gauge__target" />
        <span key={`call-${String(beat)}`} className="race-gauge__call">
          {text.call}
        </span>
      </div>
      <p
        className={`race-gauge__effort race-gauge__effort--${together ? 'great' : how}`}
        aria-live="off"
      >
        <span key={`${how}-${String(effort)}-${String(together)}`}>
          {together ? text.together : text.efforts[how]}
        </span>
      </p>
      <div
        className={`race-gauge__course race-gauge__course--${stands}`}
        role="img"
        aria-label={fill(text.course, { lead: text.leads[stands] })}
      >
        <span className="race-gauge__post">{text.post}</span>
        <Boat side={other} share={theirs} />
        <Boat side={side} share={mine} own />
      </div>
    </div>
  );
}

interface BoatProps {
  readonly side: 0 | 1;
  /** How much of the course lies behind it. */
  readonly share: number;
  readonly own?: boolean;
}

/** One of the boats, as seen from the side: always on its way to the right, where the line is. */
function Boat({ side, share, own = false }: BoatProps) {
  return (
    <span
      className={`race-gauge__lane race-gauge__lane--${String(side)}${own ? ' race-gauge__lane--own' : ''}`}
    >
      <svg
        className="race-gauge__boat"
        style={{ left: `${(share * 100).toFixed(1)}%` }}
        viewBox="0 0 44 18"
        aria-hidden="true"
      >
        <path d="M1 3c1 6 5 8 9 8h22c4 0 6-3 7-8l4 1c-1 8-5 13-11 13H11C5 17 1 12 1 3z" />
        <path d="M14 10V5m6 5V5m6 5V5" />
      </svg>
    </span>
  );
}
