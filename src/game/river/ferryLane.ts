import { RIVER_CONFIG as CONFIG } from '../../data/river';
import type { Spot } from '../navigation/Spot';
import type { FerryLane } from './Harbour';
import { Passage } from './Passage';
import type { RiverWay } from './RiverRoute';

/** The ferry, for which everybody makes way. */
export interface Liner {
  /**
   * Writes down where it will be in so many seconds; where it would be, if nobody held it up,
   * for whoever asks for that.
   */
  foresee(
    seconds: number,
    course: { x: number; z: number; yaw: number },
    unhindered?: boolean,
  ): void;
  /** Writes down where its way leads, after that share of it from the village. */
  wayAt(share: number, spot: Spot): void;
}

/** Where a boat's way crosses that of the ferry, in meters along it. */
export interface Crossing {
  readonly from: number;
  readonly to: number;
}

/** The ferry's way is looked at in so many places, and that of a boat every so many meters. */
const WAY_CHECKS = 80;
const WAY_STEP = 0.5;
/**
 * Where a crossing began, for whoever is on it when they set out; and where it begins for whoever
 * sets out right beside it, so that they look once more before they go.
 */
export const BEGUN = -100;
export const BESIDE = 1.5;

/** How finely the way of the ferry is looked at to tell how long another keeps to it. */
const LANE = { checks: 45, step: 1.5, landing: 6, ends: 18 } as const;

/** The way of the ferry, for those who have to get to the other side of it. */
export function laneOf(ferry: Liner): FerryLane {
  const spots = Array.from({ length: LANE.checks + 1 }, (_, check) => {
    const spot = { x: 0, z: 0 };
    ferry.wayAt(check / LANE.checks, spot);
    return spot;
  });
  const here: Spot = { x: 0, z: 0 };
  const isNear = ({ x, z }: Spot): boolean =>
    Math.hypot(here.x - x, here.z - z) < CONFIG.lookout.zone;
  // Of its many places these are the ones close to either end.
  const ends = spots.filter(
    (_, check) => Math.abs(check - LANE.checks / 2) > LANE.checks / 2 - LANE.landing,
  );
  return {
    gates: CONFIG.call.gates.flatMap((share) => {
      const { x, z } = spots[Math.round(share * LANE.checks)] ?? here;
      return [0, Math.PI].map((yaw) => ({ x, z, yaw }));
    }),
    stretch: (way) => {
      let [longest, run] = [0, 0];
      for (let along = 0; along <= way.length; along += LANE.step) {
        way.at(along, here);
        run = spots.some(isNear) ? run + LANE.step : 0;
        longest = Math.max(longest, run);
      }
      return longest;
    },
    passesLanding: (way) => {
      for (let along = LANE.ends; along <= way.length - LANE.ends; along += LANE.step) {
        way.at(along, here);
        if (ends.some(isNear)) return true;
      }
      return false;
    },
  };
}

/** Where a way comes too close to that of the ferry for both to be there at once. */
export function findCrossings(route: RiverWay, ferry: Liner): Crossing[] {
  const here: Spot = { x: 0, z: 0 };
  const { zone } = CONFIG.lookout;
  // Asked for once, and not again at every step along the way of the boat.
  const lane = Array.from({ length: WAY_CHECKS + 1 }, (_, check) => {
    const there = { x: 0, z: 0 };
    ferry.wayAt(check / WAY_CHECKS, there);
    return there;
  });
  const isNear = (along: number): boolean => {
    route.at(along, here);
    return lane.some(({ x, z }) => Math.hypot(here.x - x, here.z - z) < zone);
  };
  const crossings: Crossing[] = [];
  let from: number | null = null;
  const once = route instanceof Passage;
  // Twice round, for one that lies where the way begins.
  for (let along = 0; along < route.length * (once ? 1 : 2); along += WAY_STEP) {
    if (isNear(along)) from ??= along;
    else if (from !== null) {
      // Whoever begins a way in the middle of one is on it already, and has only to get off it.
      if (from === 0 && once) crossings.push({ from: BEGUN, to: along });
      else if (from > 0 && from < route.length) crossings.push({ from, to: along });
      from = null;
    }
  }
  if (once && from !== null) crossings.push({ from: from === 0 ? BEGUN : from, to: route.length });
  return crossings;
}
