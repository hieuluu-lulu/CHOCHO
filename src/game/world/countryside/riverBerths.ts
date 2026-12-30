import type { RiverBerth } from '../../pastimes/BoatLift';
import type { RiverPlacement } from '../../river/RiverTraffic';
import { JETTY_HEIGHT } from '../kit/riverside';
import { LANDING } from '../neighborhood/buildRiverside';
import { FACING, MEADOW } from '../neighborhood/layout';
import { RACE_WATER } from '../neighborhood/raceGround';
import { COUNTRY_LANDSCAPE } from './fields';
import { insideIslet, ISLET_LANDING } from './isletLayout';
import {
  BERTH,
  NORTH_SIDE,
  NORTH_WHARF,
  RIVER_TRAFFIC,
  SOUTH_SIDE,
  SOUTH_WHARF,
  VILLAGE_SIDE,
  VILLAGE_WHARF,
  type WharfPlan,
} from './riverLayout';

/** Whoever comes by boat steps onto the boards clear of the baskets, so far from the middle. */
const STEP = 2.5;
/** And their bicycle is put down in front of the walk. */
const WALK = 0.45;
/** A boat lies this far off the edge of a landing. */
const OFF = 1.04;
/** Across the end of a landing of the ferry, clear of the ferry itself on its south side. */
const NORTHWARDS = 2.4;

function berthsOf(id: RiverBerth['id'], plan: WharfPlan, side: number): RiverBerth[] {
  const out = side < plan.x ? -1 : 1;
  // On the cồn the foot of a wharf stands on the sand; on this side the bank is as low as can be.
  const bank = out > 0 ? COUNTRY_LANDSCAPE.heightAt(plan.x, plan.z) : 0;
  const yaw = out < 0 ? FACING.east : FACING.west;
  const x = plan.x + out * (plan.reach + plan.depth * 0.6);
  const y = bank + JETTY_HEIGHT;
  // At the upper wharf of the cồn they point down the river, at the others up.
  const points = id === 'north' ? FACING.south : FACING.north;
  return ([-1, 1] as const).map((end) => ({
    id,
    boat: { x: side, z: plan.z + end * BERTH, yaw: points },
    turn: out < 0 === (points === FACING.north) ? 1 : -1,
    ashore: { x, y, z: plan.z + end * STEP, yaw },
    bicycle: { x, y, z: plan.z + end * WALK, yaw },
    row: { x: 0, z: -end },
  }));
}

/** Where a boat that has been called lies at a landing of the ferry: across its end. */
function atLanding(
  id: RiverBerth['id'],
  { x, z, length }: { readonly x: number; readonly z: number; readonly length: number },
  out: 1 | -1,
): RiverBerth {
  const bank = out > 0 ? COUNTRY_LANDSCAPE.heightAt(x, z) : 0;
  const yaw = out < 0 ? FACING.east : FACING.west;
  return {
    id,
    boat: { x: x + out * (length + OFF), z: z - NORTHWARDS, yaw: FACING.north },
    turn: out < 0 ? 1 : -1,
    ashore: { x: x + out * (length - 1.1), y: bank + JETTY_HEIGHT, z: z - 0.3, yaw },
    bicycle: { x: x - out * (out < 0 ? 1.6 : 3.6), z: z + (out < 0 ? 0.5 : -0.3), yaw },
    row: { x: -out, z: 0 },
  };
}

/** Where boats lie at the wharves and the landings, and the player gets in and out. */
export const RIVER_BERTHS: readonly RiverBerth[] = [
  ...berthsOf('village', VILLAGE_WHARF, VILLAGE_SIDE),
  ...berthsOf('north', NORTH_WHARF, NORTH_SIDE),
  ...berthsOf('south', SOUTH_WHARF, SOUTH_SIDE),
  atLanding('ferry-village', { ...LANDING, x: MEADOW.west }, -1),
  atLanding('ferry-islet', ISLET_LANDING, 1),
];

/** The middle of a hull keeps so far from the banks, and from the end and edge of a wharf. */
const KEEP = { village: 5.3, islet: 4.5, edge: 0.9, end: 1.1 } as const;

const PIERS = [
  ...[VILLAGE_WHARF, NORTH_WHARF, SOUTH_WHARF].map(({ x, z, reach, length, depth }) => ({
    x,
    z,
    out: reach + depth,
    half: length / 2,
  })),
  { x: MEADOW.west, z: LANDING.z, out: LANDING.length, half: LANDING.width / 2 },
  {
    x: ISLET_LANDING.x,
    z: ISLET_LANDING.z,
    out: ISLET_LANDING.length,
    half: ISLET_LANDING.width / 2,
  },
];

/** Whether a boat can go there: clear of either bank, the wharves and the landings. */
export function isRiver(x: number, z: number): boolean {
  if (x > MEADOW.west - KEEP.village || insideIslet(x, z) > -KEEP.islet) return false;
  return PIERS.every(
    (pier) =>
      Math.abs(x - pier.x) > pier.out + KEEP.edge || Math.abs(z - pier.z) > pier.half + KEEP.end,
  );
}

/** Where ghe are raced: whoever is on the river for anything else stays out of there. */
const isRaced = (x: number, z: number): boolean =>
  x > RACE_WATER.minX && x < RACE_WATER.maxX && z > RACE_WATER.minZ && z < RACE_WATER.maxZ;

/** The boats of the river, their rounds, and all that they have to know to leave them. */
export const RIVER_PLACEMENT: RiverPlacement = {
  ...RIVER_TRAFFIC,
  chart: {
    stops: RIVER_BERTHS.map(({ id, boat, turn }) => ({ ...boat, landing: id, turn })),
    isWater: (x, z) => isRiver(x, z) && !isRaced(x, z),
  },
};
