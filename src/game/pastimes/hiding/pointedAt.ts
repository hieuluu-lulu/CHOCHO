import { HIDE_CONFIG as CONFIG } from '../../../data/hiding';
import type { Folk } from '../../entities/Folk/Folk';
import { wrapAngle, yawTowards } from '../../entities/Fauna/AnimalBody';
import type { Spot } from '../../navigation/Spot';

/** Somebody who may be one of the players: those who are look like all the others. */
export interface Suspect {
  /** Their number in the game; null for somebody who only does their shopping. */
  readonly who: number | null;
  readonly spot: Spot;
  /** Whoever stands there undisguised is recognised from farther away. */
  readonly plain: boolean;
  readonly folk: Folk | null;
}

/** So much farther away somebody is recognised who has not dressed up. */
const PLAIN_REACH = 7;
/** A right angle to the side counts for as much as so many meters. */
const ASIDE = 1.3;

/** Whom the player means who points straight ahead; null with nobody there. */
export function pointedAt(
  { x, z }: Spot,
  facing: number,
  suspects: Iterable<Suspect>,
): Suspect | null {
  const { reach, angle } = CONFIG.point;
  let best: Suspect | null = null;
  let least = Infinity;
  for (const suspect of suspects) {
    const [dx, dz] = [suspect.spot.x - x, suspect.spot.z - z];
    const away = Math.hypot(dx, dz);
    if (away > (suspect.plain ? PLAIN_REACH : reach) || away < 1e-3) continue;
    const off = Math.abs(wrapAngle(yawTowards(dx, dz) - facing));
    if (off > angle) continue;
    const cost = away + off * ASIDE;
    if (cost >= least) continue;
    [best, least] = [suspect, cost];
  }
  return best;
}
