import type { Motion } from '../../../shared/motion';
import { Hands } from '../../game/entities/Figure/Hands';
import { WASHING } from '../../game/entities/Figure/pigPoses';
import { POURED, SCOOP, STREWN } from '../../game/entities/Figure/stockPoses';
import type { Tool } from '../../game/entities/Player/HandTools';
import type { DeedEffects, DeedSeen } from '../../game/entities/Stock/DeedEffects';

/** What was so of a friend a moment ago, to tell what has just happened. */
interface Before {
  spread: number;
  raise: number;
  tilt: number;
}

/** An arm that goes out to the side like this, and so fast, strews: angles, and radians a second. */
const ARC = { from: -0.35, to: 1.3, fast: 1.6 } as const;
/** From here on something runs out of what a forearm holds up, in radians from hanging down. */
const TIPPED = { bucket: 1.45, dipper: 1.95 } as const;
/** Whoever lies on their belly, and did not a moment ago, has just come down on it. */
const FLAT = -1.2;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * What flies about while friends look after animals: their windows tell only how their joints are bent
 * and what is in their hands, and that says enough.
 */
export class FriendDeeds {
  readonly #effects: DeedEffects;
  readonly #floorAt: (x: number, z: number) => number;
  readonly #hands = new Hands(1);
  readonly #before = new Map<number, Before>();
  readonly #seen: Mutable<DeedSeen> = {
    ...{ deed: 'strew', at: 0, before: 0, yaw: 0, floor: 0 },
    hands: this.#hands,
  };

  constructor(effects: DeedEffects, floorAt: (x: number, z: number) => number) {
    this.#effects = effects;
    this.#floorAt = floorAt;
  }

  /** One step of a friend in one of the yards. */
  step(dt: number, seat: number, motion: Readonly<Motion>, tool: Tool | null): void {
    let before = this.#before.get(seat);
    const [spread, raise, tilt] = [
      motion.rightArmSpread,
      motion.rightArm + motion.rightElbow,
      motion.tilt,
    ];
    if (!before) this.#before.set(seat, (before = { spread, raise, tilt }));
    const { object } = this.#hands;
    object.position.set(motion.x, motion.y, motion.z);
    object.rotation.y = motion.facing;
    this.#seen.yaw = motion.facing;
    this.#seen.floor = this.#floorAt(motion.x, motion.z);
    const scoops = raise > TIPPED.dipper && before.raise <= TIPPED.dipper;
    if (tool === 'rice-basket') {
      const sweeps = (spread - before.spread) / Math.max(dt, 1e-3) > ARC.fast;
      if (sweeps && spread > ARC.from && spread < ARC.to) {
        const share = (spread - ARC.from) / (ARC.to - ARC.from);
        this.#show(dt, motion, 'strew', STREWN[0] + share * (STREWN[1] - STREWN[0]) * 0.98);
      }
    } else if (tool === 'bucket' || tool === 'empty-bucket') {
      if (raise > TIPPED.bucket) this.#show(dt, motion, 'pour', (POURED[0] + POURED[1]) / 2);
    } else if (tool === 'scoop') {
      if (scoops) {
        const slides = SCOOP.from + SCOOP.lasts * SCOOP.slides;
        this.#show(dt, motion, 'ladle', slides + 0.005, slides - 0.005);
      }
    } else if (tool === 'dipper') {
      if (raise > TIPPED.dipper) this.#show(dt, motion, 'wash', WASHING.pours + 0.05);
    } else if (tool === 'loofah') this.#show(dt, motion, 'wash', 0.5);
    else if (tilt < FLAT && before.tilt >= FLAT && motion.settled === 0)
      this.#effects.splash(object.position, motion.facing, this.#seen.floor, 0.55);
    [before.spread, before.raise, before.tilt] = [spread, raise, tilt];
  }

  #show(
    dt: number,
    motion: Readonly<Motion>,
    deed: DeedSeen['deed'],
    at: number,
    before = at,
  ): void {
    this.#hands.take(motion);
    const seen = this.#seen;
    [seen.deed, seen.at, seen.before] = [deed, at, before];
    this.#effects.step(dt, seen);
  }
}
