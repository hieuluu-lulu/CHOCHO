import { PALETTE } from '../../../../data/palette';
import { COUNTRY_HOUSE_VERANDA, OVERHANG, type CountryHouseFrame } from '../countryHouseFrame';
import type { RoofPlan } from '../countryParts';
import { tube } from '../shapes';
import { addThatch } from '../thatch';
import { addHips } from '../thatchHips';
import type { HouseModule } from './site';

/** Underside of the thatch at its edge, the same all round, and its rise per meter. */
export const THATCH_EAVE = 2.36;
export const THATCH_PITCH = 0.8;
/** It reaches so far past the rear wall, and over the gables. */
const REACH = { rear: 0.4, side: 0.35 } as const;
/** Its straw hangs so far beyond the eaves. */
const FRINGE = 0.14;
const POLE = 0.04;

/** Of the whole roof: its middle along Z, half its depth, and how high it rises. */
export function thatchOf(depth: number): {
  readonly middle: number;
  readonly halfZ: number;
  readonly rise: number;
} {
  const before = -(depth / 2 + COUNTRY_HOUSE_VERANDA + OVERHANG.front);
  const behind = depth / 2 + REACH.rear;
  const halfZ = (behind - before) / 2;
  return { middle: (before + behind) / 2, halfZ, rise: halfZ * THATCH_PITCH };
}

/** The roof as a plan whose hipped ends are steeper than its slopes. */
function planOf({ width, depth }: CountryHouseFrame): RoofPlan {
  const { halfZ, rise } = thatchOf(depth);
  const half = width / 2 + REACH.side;
  const ridge = Math.max(half - rise * 0.78, 0.6);
  return { minX: -half, maxX: half, halfZ, rise, ridge: [-ridge, ridge] };
}

/**
 * Mái lá: one great roof of thatch over the house and its veranda, level all round and hipped at
 * both ends. A pole and pairs of crossed sticks hold down the ridge.
 */
export const thatchedRoof: HouseModule = (world, { frame, solid }) => {
  const plan = planOf(frame);
  const { middle } = thatchOf(frame.depth);
  world.place({ z: middle }, (prop) => {
    if (solid)
      prop.solidBox((plan.maxX + FRINGE) * 2, frame.top - THATCH_EAVE, (plan.halfZ + FRINGE) * 2, {
        y: THATCH_EAVE,
      });
    const ridge =
      THATCH_EAVE + addThatch(prop, plan, { y: THATCH_EAVE }, { hollow: true, large: 1.22 }) + POLE;
    addHips(prop, plan, THATCH_EAVE);
    const [from, to] = plan.ridge;
    prop.shape(tube([from - 0.25, ridge, 0], [to + 0.25, ridge, 0], POLE, 6), PALETTE.bambooOld);
    const pairs = Math.max(Math.round((to - from) / 0.9), 2);
    for (let pair = 0; pair < pairs; pair += 1) {
      const x = from + ((pair + 0.5) / pairs) * (to - from);
      for (const side of [-1, 1]) {
        const stick = tube(
          [x, ridge - 0.42, side * 0.42],
          [x, ridge + 0.2, side * -0.11],
          0.027,
          5,
        );
        prop.shape(stick, PALETTE.bambooOld);
      }
    }
  });
};
