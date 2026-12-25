import { TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { shaded } from './loft';
import { tube, turned } from './shapes';

/** How wide a basket boat is at its rim, and how deep. */
export const BASKET_BOAT = { radius: 0.98, height: 0.5 } as const;
const SEGMENTS = 28;
const RIBS = 6;
/** From the middle of its bottom out to the rim. */
const BOWL: readonly (readonly [radius: number, height: number])[] = [
  [0.001, 0],
  [0.4, 0.015],
  [0.68, 0.075],
  [0.86, 0.19],
  [0.95, 0.34],
  [0.98, 0.5],
];

/** Strips of bamboo over and under each other: light and dark by turns, all round and upwards. */
const woven = (x: number, y: number, z: number): number => {
  const round = Math.floor((Math.atan2(z, x) / Math.PI) * SEGMENTS);
  const up = Math.floor(Math.hypot(x, z) * 9 + y * 9);
  return (round + up) % 2 === 0 ? 1.12 : 0.84;
};

export interface BasketBoatOptions extends Offset {
  /** Afloat or on its bottom, or turned over on the sand to dry. */
  readonly over?: boolean;
  /** Its paddle lies across it. */
  readonly paddle?: boolean;
  /** Whether it lies ashore and blocks the way. */
  readonly solid?: boolean;
}

/**
 * Thuyền thúng: a round boat woven of split bamboo like a basket and tarred on the outside, with a
 * thick rim, a board to sit on and one paddle.
 */
export function addBasketBoat(
  world: WorldBuilder,
  { over = false, paddle = !over, solid = true, ...origin }: BasketBoatOptions,
): void {
  world.place(origin, (prop) => {
    const { radius, height } = BASKET_BOAT;
    const flip = over ? -1 : 1;
    const lift = over ? height + 0.03 : 0;
    const outside = shaded(turned(BOWL, SEGMENTS).toNonIndexed(), ({ x, y, z }) => woven(x, y, z));
    const inside = shaded(
      turned(
        [...BOWL].reverse().map(([reach, y]): [number, number] => [reach * 0.965, y + 0.014]),
        SEGMENTS,
      ).toNonIndexed(),
      ({ x, y, z }) => woven(x, y, z) * (0.72 + (y / height) * 0.3),
    );
    const rim = new TorusGeometry(radius - 0.005, 0.038, 6, SEGMENTS).rotateX(Math.PI / 2);
    rim.translate(0, height, 0);
    for (const [shape, color] of [
      [outside, '#6B4A30'],
      [inside, '#C99B57'],
      [rim, PALETTE.bambooOld],
    ] as const) {
      // Turned over it is turned half round, not mirrored.
      if (over) shape.rotateX(Math.PI);
      prop.shape(shape, color, { y: lift });
    }
    for (let tie = 0; tie < 14; tie += 1) {
      const angle = (tie / 14) * Math.PI * 2;
      const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      const y = lift + flip * height;
      prop.box(PALETTE.woodDark, 0.045, 0.095, 0.045, { x, y: y - 0.048, z, yaw: -angle });
    }
    if (!over) {
      for (let rib = 0; rib < RIBS; rib += 1) {
        const angle = (rib / RIBS) * Math.PI;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        for (const side of [-1, 1])
          prop.shape(
            tube([0, 0.04, 0], [cos * side * 0.72, 0.13, sin * side * 0.72], 0.014, 3),
            PALETTE.bambooOld,
          );
      }
      prop.box(PALETTE.wood, 1.72, 0.04, 0.24, { y: 0.33, z: 0.16 }, 'wood');
    }
    if (paddle) {
      prop.shape(tube([-1.25, 0.5, -0.34], [0.72, 0.58, 0.12], 0.024, 5), PALETTE.bambooOld);
      prop.box(PALETTE.wood, 0.5, 0.03, 0.17, { x: 0.9, y: 0.57, z: 0.16, yaw: -0.23 }, 'wood');
    }
    if (solid) prop.solidCylinder(radius * 0.94, height + 0.05);
  });
}
