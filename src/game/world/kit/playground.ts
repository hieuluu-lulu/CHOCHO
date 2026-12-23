import { IcosahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { tube, type Point } from './shapes';

const GOAL = { height: 2.45, depth: 1.1, post: 0.055 };

/**
 * Khung thành tre: a football goal lashed together from bamboo, its mouth towards -Z, with a
 * net of old fishing line. Only its two posts block; the ball goes in, and so does the player.
 */
export function addBambooGoal(
  world: WorldBuilder,
  { width = 3.6, ...origin }: Offset & { readonly width?: number },
): void {
  world.place(origin, (prop) => {
    const half = width / 2;
    const { height, depth, post } = GOAL;
    for (const side of [-1, 1]) {
      const x = side * half;
      prop.solidCylinder(0.09, height, { x });
      prop.shape(tube([x, 0, 0], [x, height, 0], post, 6), PALETTE.bambooOld);
      // A stay behind each post, and the lashing where they meet.
      prop.shape(tube([x, 0, depth], [x, height - 0.1, 0], 0.035, 5), PALETTE.bamboo);
      prop.cylinder(PALETTE.sunlitCream, post + 0.012, 0.1, { x, y: height - 0.16, sides: 6 });
    }
    const bar: readonly [Point, Point] = [
      [-half - 0.12, height - 0.06, 0],
      [half + 0.12, height - 0.06, 0],
    ];
    prop.shape(tube(...bar, post, 6), PALETTE.bambooOld);
    prop.shape(tube([-half, 0.04, depth], [half, 0.04, depth], 0.03, 5), PALETTE.bamboo);
    // The net sags from the bar to the pole on the ground behind.
    const lines = 9;
    for (let index = 0; index <= lines; index += 1) {
      const x = -half + (index / lines) * width;
      prop.shape(tube([x, height - 0.08, 0], [x, 0.05, depth], 0.008, 3), PALETTE.wallWhite);
    }
    for (const lift of [0.3, 0.6]) {
      const [y, z] = [height * (1 - lift), depth * lift];
      prop.shape(tube([-half, y, z], [half, y, z], 0.008, 3), PALETTE.wallWhite);
    }
  });
}

/** A plastic football, red and white, left where the last game ended. It can be stood on. */
export function addFootball(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const radius = 0.17;
    prop.solidCylinder(radius, radius * 2);
    prop.shape(new IcosahedronGeometry(radius, 1), PALETTE.wallWhite, { y: radius });
    for (const [x, y, z] of [
      [0, 1, 0],
      [0.75, 0.3, 0.55],
      [-0.75, 0.3, 0.55],
      [0, 0.3, -0.95],
    ] as const) {
      const patch = new IcosahedronGeometry(radius * 0.42, 0);
      prop.shape(patch, PALETTE.plasticRed, {
        x: x * radius * 0.72,
        y: radius + y * radius * 0.72,
        z: z * radius * 0.72,
      });
    }
  });
}
