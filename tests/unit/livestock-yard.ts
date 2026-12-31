import {
  BREEDS,
  STOCK_IDS,
  type AnimalLook,
  type Growth,
  type StockId,
  type YardLook,
} from '../../src/data/livestock';
import type { AnimalCall, Visitor } from '../../src/game/entities/Fauna/AnimalBody';
import { Barnyard, type BarnHour } from '../../src/game/entities/Livestock/Barnyard';
import type { BackyardPlace } from '../../src/game/pastimes/HomePlaces';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { NEIGHBORHOOD_HOME } from '../../src/game/world/neighborhood/home';
import { createRandom } from '../../src/utils/createRandom';

export const DT = 1 / 60;
export const PLACE: BackyardPlace = NEIGHBORHOOD_HOME.backyard;
export const DAY: BarnHour = { home: false, asleep: false };
export const EVENING: BarnHour = { home: true, asleep: false };
export const NIGHT: BarnHour = { home: true, asleep: true };

/** Half of the way through the gate. */
const GATE = 0.8;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
export type Someone = Mutable<Visitor>;

/** A wall by its middle and half of its width and depth. */
export const wall = (x: number, z: number, halfX: number, halfZ: number): Solid => ({
  ...{ kind: 'box', x, z, halfX, halfZ, yaw: 0, minY: 0, maxY: 1.5 },
});

/**
 * Flat ground with a wall round the yard, closed but for the gate if that is `open`, and nothing
 * else that the plan does not say.
 */
export function flatWorld(others: readonly Solid[] = [], open = false): CollisionWorld {
  const { minX, maxX, minZ, maxZ } = PLACE.bounds;
  const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  const [halfX, halfZ] = [(maxX - minX) / 2 + 0.3, (maxZ - minZ) / 2 + 0.3];
  const walls = [
    ...(open ? besideGate(minX - 0.3) : [wall(x - halfX, z, 0.1, halfZ)]),
    wall(x + halfX, z, 0.1, halfZ),
    wall(x, z - halfZ, halfX, 0.1),
    wall(x, z + halfZ, halfX, 0.1),
  ];
  const wide = { minX: x - 90, maxX: x + 90, minZ: z - 90, maxZ: z + 90 };
  return new CollisionWorld([...walls, ...others], wide);
}

/** The two halves of the wall in which the gate is. */
function besideGate(x: number): readonly Solid[] {
  const { bounds, gate } = PLACE;
  const [low, high] = [bounds.minZ - 0.3, gate.z - GATE];
  const [next, last] = [gate.z + GATE, bounds.maxZ + 0.3];
  return [
    wall(x, (low + high) / 2, 0.1, (high - low) / 2),
    wall(x, (next + last) / 2, 0.1, (last - next) / 2),
  ];
}

export interface Kept {
  readonly growth: Growth;
  readonly cock?: boolean;
}

/** A yard in which these live, in the first places of their kind. */
export function lookOf(
  kept: Partial<Record<StockId, readonly (Kept | null)[]>>,
  more: Partial<Pick<YardLook, 'brood' | 'clean'>> & {
    readonly fed?: boolean;
    readonly eggs?: number;
  } = {},
): YardLook {
  const pens = Object.fromEntries(
    STOCK_IDS.map((id) => {
      const animals = Array.from({ length: BREEDS[id].room }, (_, slot): AnimalLook | null => {
        const one = kept[id]?.[slot];
        return one ? { growth: one.growth, cock: one.cock ?? false } : null;
      });
      return [id, { animals, fed: more.fed ?? true, eggs: id === 'pig' ? 0 : (more.eggs ?? 0) }];
    }),
  ) as unknown as YardLook['pens'];
  return { pens, brood: more.brood ?? 0, clean: more.clean ?? true };
}

export const FULL = {
  chicken: [
    { growth: 'grown' },
    { growth: 'grown', cock: true },
    { growth: 'half' },
    { growth: 'young' },
    { growth: 'young' },
  ],
  duck: [{ growth: 'grown' }, { growth: 'grown' }, { growth: 'half' }, { growth: 'young' }],
  pig: [{ growth: 'grown' }, { growth: 'half' }],
} as const satisfies Partial<Record<StockId, readonly Kept[]>>;

/** Somebody who stands at a spot. */
export const someone = (x: number, z: number, speed = 0, facing = 0): Someone => ({
  ...{ x, z, facing, speed, riding: false },
});

export function raise(seed = 7, world = flatWorld()) {
  const calls: AnimalCall[] = [];
  const barn = new Barnyard({
    ...{ place: PLACE, world, random: createRandom(seed) },
    call: (call) => {
      calls.push(call);
    },
  });
  /** Lets some time pass; `each` is asked after every step. */
  const run = (
    seconds: number,
    visitors: readonly Visitor[],
    hour: BarnHour = DAY,
    each?: (time: number) => void,
  ): void => {
    const steps = Math.round(seconds / DT);
    for (let step = 0; step < steps; step += 1) {
      barn.step(DT, visitors, hour);
      barn.pig.step(DT, visitors);
      each?.(step * DT);
    }
  };
  return { barn, calls, run };
}
