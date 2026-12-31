import { PALETTE } from '../../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../../WorldBuilder';
import { addCulm, addTie } from '../bambooWork';
import { VERANDA_FLOOR } from '../countryHouseFrame';
import { tube, type Point } from '../shapes';

/** The gap in the fence for it, and how far beyond that the fence begins on both sides. */
export const WICKET = { width: 1.1, height: 0.98, post: 0.055, beside: 0.09 } as const;
/** How deep the stone is that lies under it. */
const SILL = { depth: 0.46, stones: 2 } as const;

/**
 * What stands of a wicket gate in a fence along X: two posts with a stick across, and between them
 * a sill of stone, a step for a person and too high for a dog. Its leaf is `addWicketLeaf`.
 */
export function addWicketFrame(world: WorldBuilder, origin: Offset): void {
  const { width, height, post, beside } = WICKET;
  world.place(origin, (prop) => {
    for (const side of [-1, 1]) {
      const x = side * (width / 2 + post);
      const tall = height + 0.16 + (side + 1) * 0.03;
      prop.solidBox(beside * 2, 1, 0.16, { x });
      addCulm(prop, [x, 0, 0], [x + side * 0.015, tall, 0], post, PALETTE.bambooOld, 7);
    }
    prop.solidBox(width, VERANDA_FLOOR, SILL.depth);
    const long = width / SILL.stones;
    for (let stone = 0; stone < SILL.stones; stone += 1) {
      const x = (stone + 0.5) * long - width / 2;
      const y = VERANDA_FLOOR - stone * 0.008;
      const deep = SILL.depth - stone * 0.04;
      prop.box(PALETTE.stone, long - 0.018, y, deep, { x, yaw: stone * 0.03 }, 'plaster');
    }
  });
}

/** The leaf, hung at the origin and reaching towards +X: a frame of culms filled with split bamboo. */
export function addWicketLeaf(prop: PropBuilder): void {
  const { width, height, post } = WICKET;
  const [near, far] = [post * 0.6, width - 0.03];
  const [low, high] = [VERANDA_FLOOR + 0.06, height];
  const rod = (from: Point, to: Point, radius: number): void => {
    addCulm(prop, from, to, radius, PALETTE.bambooOld, 6);
  };
  for (const x of [near, far]) rod([x, low - 0.02, 0], [x, high + 0.04, 0], 0.024);
  for (const y of [low + 0.04, (low + high) / 2, high - 0.05])
    rod([near, y, 0], [far, y, 0], 0.019);
  rod([near, low + 0.05, 0.02], [far, high - 0.06, 0.02], 0.016);
  const slats = 11;
  for (let slat = 0; slat < slats; slat += 1) {
    const x = near + ((slat + 0.5) / slats) * (far - near);
    const top = high - 0.02 + ((slat * 7) % 4) * 0.014;
    const color = slat % 2 === 0 ? PALETTE.bamboo : PALETTE.straw;
    prop.shape(tube([x, low, -0.02], [x, top, -0.02], 0.016, 4), color);
  }
  // Two rings of cane are its hinges.
  for (const y of [low + 0.12, high - 0.12]) addTie(prop, [-0.012, y, 0], post * 1.25, 'y');
}
