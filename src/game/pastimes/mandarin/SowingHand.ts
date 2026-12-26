import { MathUtils } from 'three';
import { idleSowing, type Sowing } from '../../entities/Figure/boardPoses';
import { spotOf, stoolOf } from './boardPlan';
import type { MandarinTable } from './MandarinTable';
import { HAND, type Side } from './rules';

/** Nearer than this one need not stretch for a square, and farther than that one cannot. */
const REACH = { near: 0.62, far: 1.3 } as const;
const DAMPING = { move: 15, rest: 7, dip: 14 } as const;

/** Where on the board stones are being moved just now: the hand that does it is over that place. */
export function handAt({ doing }: MandarinTable): number | null {
  if (!doing) return null;
  const { from, to } = doing.step;
  return doing.doing === 'scoop' || doing.doing === 'win' ? from : to === HAND ? from : to;
}

/** The right hand of whoever sits on one side of the board, as it follows the stones they move. */
export class SowingHand {
  readonly sowing: Sowing = idleSowing();
  #last: unknown = null;

  step(dt: number, table: MandarinTable, side: Side | null): void {
    const { sowing } = this;
    const { doing } = table;
    const place = doing?.side === side ? handAt(table) : null;
    sowing.dip = MathUtils.damp(sowing.dip, 0, DAMPING.dip, dt);
    if (place === null || side === null) {
      sowing.work = MathUtils.damp(sowing.work, 0, DAMPING.rest, dt);
      this.#last = null;
      return;
    }
    if (doing !== this.#last) sowing.dip = 1;
    this.#last = doing;
    const [spot, stool] = [spotOf(place), stoolOf(side)];
    const way = side === 0 ? 1 : -1;
    const [ahead, right] = [(stool.z - spot.z) * way, (spot.x - stool.x) * way];
    const reach = MathUtils.smoothstep(Math.hypot(ahead, right), REACH.near, REACH.far);
    sowing.work = MathUtils.damp(sowing.work, 1, DAMPING.move, dt);
    sowing.reach = MathUtils.damp(sowing.reach, reach, DAMPING.move, dt);
    sowing.aim = MathUtils.damp(sowing.aim, Math.atan2(right, ahead), DAMPING.move, dt);
  }
}
