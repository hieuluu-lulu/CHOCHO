import { BoxGeometry, CylinderGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { tube, type Point } from './shapes';

/** Footprint and height of what blocks the way: low enough to be jumped onto. */
const SOLID = { width: 0.5, height: 1.05, length: 1.75 };
const WHEEL_RADIUS = 0.33;
const TYRE = 0.025;
/** Hubs, front and rear. The bicycle is as long as the solid. */
const AXLE = SOLID.length / 2 - WHEEL_RADIUS;
const FRONT_HUB: Point = [0, WHEEL_RADIUS, -AXLE];
const REAR_HUB: Point = [0, WHEEL_RADIUS, AXLE];
const CRANK: Point = [0, 0.3, 0.1];
const SEAT_LUG: Point = [0, 0.8, 0.26];
const HEAD_TOP: Point = [0, 0.9, -0.37];
const HEAD_BOTTOM: Point = [0, 0.66, -0.43];
const BAR: Point = [0, 0.97, -0.33];
/** The bicycle rests on its stand, tilted to its left by this angle in radians. */
const LEAN = 0.09;

/** One tube of the bicycle: from, to, radius, and whether it is painted or bare steel. */
type FrameTube = readonly [from: Point, to: Point, radius: number, painted: boolean];
const FRAME: readonly FrameTube[] = [
  [HEAD_BOTTOM, HEAD_TOP, 0.028, true],
  [[0, 0.86, -0.38], [0, 0.78, 0.25], 0.02, true],
  [HEAD_BOTTOM, CRANK, 0.022, true],
  [CRANK, SEAT_LUG, 0.022, true],
  [SEAT_LUG, [0, 0.9, 0.29], 0.012, false],
  [HEAD_TOP, BAR, 0.015, false],
  [[-0.22, 0.97, -0.33], [0.22, 0.97, -0.33], 0.013, false],
  ...[-1, 1].flatMap((side): FrameTube[] => {
    const x = side * 0.045;
    return [
      [[x, 0.66, -0.43], [x, FRONT_HUB[1], FRONT_HUB[2]], 0.014, true],
      [[x, CRANK[1], CRANK[2]], [x, REAR_HUB[1], REAR_HUB[2]], 0.013, true],
      [[x, 0.78, 0.25], [x, REAR_HUB[1], REAR_HUB[2]], 0.011, true],
      [[x, 0.72, 0.72], [x, REAR_HUB[1], REAR_HUB[2]], 0.008, false],
    ];
  }),
];

/**
 * Old city bicycle parked on its stand, front wheel towards -Z: mudguards, a rack and a basket.
 * It blocks as one box that can be jumped onto.
 */
export function addBicycle(
  world: WorldBuilder,
  { color, ...origin }: Offset & { readonly color: string },
): void {
  world.place(origin, (prop) => {
    prop.solidBox(SOLID.width, SOLID.height, SOLID.length);
    /** Adds a part that was built for an upright bicycle. */
    const add = (geometry: BufferGeometry, tint: string): void => {
      prop.shape(geometry.rotateZ(LEAN), tint);
    };
    const box = (tint: string, size: Point, [x, y, z]: Point): void => {
      add(new BoxGeometry(...size).translate(x, y, z), tint);
    };

    for (const [from, to, radius, painted] of FRAME) {
      add(tube(from, to, radius), painted ? color : PALETTE.steel);
    }
    for (const side of [-1, 1]) {
      const grip = tube([side * 0.22, 0.97, -0.33], [side * 0.235, 0.96, -0.18], 0.02);
      add(grip, PALETTE.rubber);
    }
    add(tube([-0.03, 0.3, 0.22], [-0.2, 0.012, 0.32], 0.011), PALETTE.gateCharcoal);

    for (const [hub, start, arc] of [
      [FRONT_HUB, 0.3, 0.75],
      [REAR_HUB, 0.2, 0.9],
    ] as const) {
      const [, y, z] = hub;
      const place = (part: BufferGeometry): BufferGeometry =>
        part.rotateY(Math.PI / 2).translate(0, y, z);
      add(place(new TorusGeometry(WHEEL_RADIUS - TYRE, TYRE, 4, 14)), PALETTE.rubber);
      for (const turn of [0, 1, 2]) {
        const spoke = new BoxGeometry(0.008, (WHEEL_RADIUS - TYRE) * 2, 0.008);
        add(spoke.rotateX((turn * Math.PI) / 3).translate(0, y, z), PALETTE.steel);
      }
      // Mudguard over the top of the wheel, from `start` to `start + arc` half turns.
      const guard = new TorusGeometry(WHEEL_RADIUS + 0.015, 0.018, 3, 7, Math.PI * arc);
      add(place(guard.scale(1, 1, 1.6).rotateZ(Math.PI * start)), color);
    }

    // Saddle, rack, chain guard, cranks and pedals.
    box(PALETTE.woodDark, [0.15, 0.05, 0.27], [0, 0.925, 0.3]);
    box(PALETTE.gateCharcoal, [0.13, 0.015, 0.34], [0, 0.725, 0.6]);
    box(color, [0.015, 0.07, 0.46], [0.055, 0.33, 0.33]);
    box(PALETTE.steel, [0.02, 0.17, 0.03], [0.075, 0.225, 0.1]);
    box(PALETTE.steel, [0.02, 0.17, 0.03], [-0.075, 0.375, 0.1]);
    box(PALETTE.rubber, [0.09, 0.02, 0.06], [0.125, 0.15, 0.1]);
    box(PALETTE.rubber, [0.09, 0.02, 0.06], [-0.125, 0.45, 0.1]);

    // Basket on the handlebar: a tapered box of wicker with a dark opening.
    const basket = new CylinderGeometry(0.17, 0.13, 0.2, 4).rotateY(Math.PI / 4);
    add(basket.translate(0, 0.84, -0.57), PALETTE.wood);
    box(PALETTE.woodDark, [0.19, 0.012, 0.19], [0, 0.943, -0.57]);
  });
}
