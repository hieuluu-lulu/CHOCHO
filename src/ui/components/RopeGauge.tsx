import type { RopeView } from '../../game/GameplayHud';
import { fill, strings } from '../strings';

const text = strings.play.games.tug;
/** From here on, of 100, a pull was right on the beat, or near enough to it. */
const GREAT = 80;
const GOOD = 45;
/** So little is even. */
const EVEN = 0.08;

function praise(effort: number | null): keyof typeof text.efforts {
  if (effort === null) return 'none';
  if (effort >= GREAT) return 'great';
  return effort >= GOOD ? 'good' : 'poor';
}

/**
 * Kéo co: a ring that closes with every beat, hò, dô, ta; how well the player has pulled; and how
 * far the rope is on their side, which is always the left one.
 */
export function RopeGauge({ rope }: { readonly rope: RopeView }) {
  const { beat, lead, effort } = rope;
  const how = praise(effort);
  const stands = lead > EVEN ? 'ahead' : lead < -EVEN ? 'behind' : 'even';
  return (
    <div className="rope-gauge">
      <div className="rope-gauge__beat" aria-hidden="true">
        {/* Each beat begins anew: the ring, and the three words. */}
        <span key={`ring-${String(beat)}`} className="rope-gauge__ring" />
        <span className="rope-gauge__target" />
        <span key={`call-${String(beat)}`} className="rope-gauge__calls">
          {text.calls.map((call) => (
            <span key={call} className="rope-gauge__call">
              {call}
            </span>
          ))}
        </span>
      </div>
      <p className={`rope-gauge__effort rope-gauge__effort--${how}`} aria-live="off">
        <span key={`${how}-${String(effort)}`}>{text.efforts[how]}</span>
      </p>
      <div
        className={`rope-gauge__rope rope-gauge__rope--${stands}`}
        role="img"
        aria-label={fill(text.rope, { lead: text.leads[stands] })}
      >
        <span className="rope-gauge__cloth" style={{ left: `${String(50 - lead * 46)}%` }} />
      </div>
    </div>
  );
}
