import type { Bounds } from '../../physics/CollisionWorld';
import type { Patch, Strip } from '../ground/trails';
import { area } from '../neighborhood/layout';
import {
  DOG_YARD,
  DOG_YARD_GATE,
  DOG_YARD_HEDGE,
  DOG_YARD_HOLE,
  DOG_YARD_HOUSE,
} from './dogYardLayout';

/** Weeds are left standing along the foot of the hedge. */
const WEEDS = DOG_YARD_HEDGE.thickness / 2 + 0.45;
const { minX, maxX, minZ, maxZ } = DOG_YARD;
const [gate, hole] = [DOG_YARD_GATE.width / 2, DOG_YARD_HOLE.width / 2];

/** A strip of old bricks before the veranda, on which rice is dried. */
export const DOG_YARD_SLABS: Bounds = area(
  DOG_YARD_HOUSE.maxX,
  DOG_YARD_HOUSE.minZ + 0.3,
  DOG_YARD_HOUSE.maxX + 1.5,
  DOG_YARD_HOUSE.maxZ - 0.3,
);

/**
 * What three dogs and an old man have trodden bare: the yard, the corner with the heap behind the
 * house, and the ways out by the gate and by the hole.
 */
export const DOG_YARD_EARTH: readonly Strip[] = [
  area(DOG_YARD_SLABS.maxX, minZ + WEEDS, maxX - WEEDS, maxZ - WEEDS),
  area(minX + WEEDS, minZ + WEEDS, DOG_YARD_SLABS.maxX, DOG_YARD_HOUSE.minZ - 0.5),
  area(maxX - WEEDS, DOG_YARD_GATE.z - gate, maxX + 0.7, DOG_YARD_GATE.z + gate),
  area(DOG_YARD_HOLE.x - hole, minZ - 1, DOG_YARD_HOLE.x + hole, minZ + WEEDS),
].map((strip) => ({ ...strip, yard: true }));

/**
 * Where people come by and stand about before the hedge: from the lane past the foot of the bricks to
 * the basket, and on to the bund in the north.
 */
export const DOG_YARD_BARE: readonly Patch[] = [
  [-2.5, -66.4, 0.9, 1.5],
  [-2.7, -68.2, 1.2, 1.5],
  [-2.1, -70.2, 0.8, 1.6],
  [-1.9, -72.6, 1.5, 2],
  [-1.7, -75.6, 2.1, 2],
  [-0.9, -77.6, 0.9, 1.5],
  [DOG_YARD_HOLE.x, -78.1, 1.5, 0.9],
];

/** Whether so many people have stood there that no grass comes up any more. */
export function isTroddenBare(x: number, z: number): boolean {
  return DOG_YARD_BARE.some(
    ([atX, atZ, reachX, reachZ]) => ((x - atX) / reachX) ** 2 + ((z - atZ) / reachZ) ** 2 < 1,
  );
}
