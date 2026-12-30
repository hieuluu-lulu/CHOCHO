import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import type { RoofPlan } from './countryParts';
import { tube } from './shapes';
import { addThatch } from './thatch';

/** Half of its length and depth from post to post, and how far the thatch hangs over them. */
export const BEACH_SHELTER = { x: 3.1, z: 1.9, over: 0.5 } as const;
const EAVE = 2.35;
const SEAT = { top: 0.44, depth: 0.42, back: 0.3 } as const;

/**
 * Chòi lá nghỉ mát: a long roof of palm leaves on six posts, open all round, with a bench along its
 * back. Out of the sun at noon, and out of the rain for everybody on this part of the beach. It
 * faces -Z.
 */
export function addBeachShelter(world: WorldBuilder, origin: Offset): void {
  const { x: halfX, z: halfZ, over } = BEACH_SHELTER;
  world.place(origin, (prop) => {
    const plan: RoofPlan = {
      minX: -halfX - over,
      maxX: halfX + over,
      halfZ: halfZ + over,
      rise: 1.35,
      ridge: [-halfX + 0.9, halfX - 0.9],
    };
    const top = EAVE + addThatch(prop, plan, { y: EAVE }, { hang: 0.22 });
    prop.solidBox((halfX + over) * 2, top - EAVE, (halfZ + over) * 2, { y: EAVE });
    for (const z of [-halfZ, halfZ]) {
      for (const x of [-halfX, 0, halfX]) {
        prop.shape(tube([x, -0.5, z], [x, EAVE + 0.12, z], 0.075, 7, 0.062), PALETTE.bark);
        prop.solidCylinder(0.09, top, { x, z });
      }
      const beam = tube([-halfX - 0.3, EAVE, z], [halfX + 0.3, EAVE, z], 0.05, 6);
      prop.shape(beam, PALETTE.bambooOld);
    }
    for (const x of [-halfX, 0, halfX])
      prop.shape(tube([x, EAVE, -halfZ], [x, EAVE, halfZ], 0.045, 6), PALETTE.bambooOld);
    addSeat(prop, halfX, halfZ - SEAT.back);
  });
}

/** Split bamboo on short legs, from post to post. */
function addSeat(prop: PropBuilder, half: number, z: number): void {
  const { top, depth } = SEAT;
  const long = half * 2 - 0.5;
  prop.solidBox(long, top, depth, { z });
  for (let slat = 0; slat < 4; slat += 1) {
    const at = z - depth / 2 + 0.06 + slat * 0.1;
    const line = tube([-long / 2, top - 0.03, at], [long / 2, top - 0.03, at], 0.042, 5);
    prop.shape(line, slat % 2 === 0 ? PALETTE.bamboo : PALETTE.bambooOld);
  }
  for (const x of [-long / 2 + 0.2, 0, long / 2 - 0.2])
    for (const side of [-0.13, 0.13])
      prop.shape(tube([x, -0.2, z + side], [x, top - 0.05, z + side], 0.032, 5), PALETTE.bambooOld);
}
