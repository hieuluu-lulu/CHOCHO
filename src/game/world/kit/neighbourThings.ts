import { BoxGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { paperDiamond } from './kiteStand';
import { tube, turned } from './shapes';

/*
 * What tells one living room from the next: a thing or two that belong to whoever lives there.
 * Whatever hangs on a wall has its front towards -Z, and its place is where it touches the wall.
 */

/** Tí's paper kite, hung up by its string until there is wind again. */
export function addWallKite(
  world: WorldBuilder,
  { paper, trim, ...origin }: Offset & { readonly paper: string; readonly trim: string },
): void {
  world.place(origin, (prop) => {
    prop.shape(paperDiamond(0.36, -0.48, 0.48), paper, { z: -0.03 });
    prop.shape(paperDiamond(0.15, -0.2, 0.22), trim, { z: -0.045 });
    prop.shape(tube([0, -0.48, -0.03], [0.1, -0.98, -0.03], 0.02, 3), trim);
    for (const y of [-0.66, -0.86])
      prop.shape(paperDiamond(0.08, y - 0.05, y + 0.05), paper, { x: 0.05, z: -0.045 });
  });
}

/** A football that has seen many a goal between two sandals. */
export function addFootball(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const radius = 0.13;
    prop.shape(new IcosahedronGeometry(radius, 2), PALETTE.wallWhite, { y: radius });
    for (const [x, y, z] of [
      [0, 1, 0.12],
      [0.86, 0.3, -0.38],
      [-0.7, 0.25, -0.66],
      [0.1, -0.1, -0.98],
      [-0.62, 0.4, 0.66],
    ] as const) {
      const patch = new IcosahedronGeometry(0.045, 0).scale(1, 1, 1);
      const out = (radius - 0.024) / Math.hypot(x, y, z);
      prop.shape(patch, PALETTE.gateCharcoal, { x: x * out, y: radius + y * out, z: z * out });
    }
  });
}

/** The radio that bác Tư listens to once the shop is closed. Its front is towards -Z. */
export function addRadio(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.box(PALETTE.bark, 0.38, 0.22, 0.13, {}, 'wood');
    prop.box('#E9DFC8', 0.34, 0.07, 0.01, { y: 0.12, z: -0.067 });
    prop.box('#D8432F', 0.008, 0.06, 0.012, { x: 0.05, y: 0.125, z: -0.071 });
    prop.box(PALETTE.woodDark, 0.2, 0.09, 0.012, { x: -0.06, y: 0.02, z: -0.066 });
    for (let slat = 0; slat < 4; slat += 1)
      prop.box(PALETTE.gold, 0.19, 0.006, 0.014, { x: -0.06, y: 0.032 + slat * 0.02, z: -0.068 });
    for (const x of [0.08, 0.14]) {
      const knob = new CylinderGeometry(0.022, 0.022, 0.03, 10).rotateX(Math.PI / 2);
      prop.shape(knob, PALETTE.gold, { x, y: 0.06, z: -0.075 });
    }
    prop.shape(tube([0.16, 0.22, 0.03], [0.34, 0.56, 0.03], 0.006, 4), PALETTE.steel);
  });
}

/** Lịch tờ: a calendar with a picture above, and a page for every day. */
export function addWallCalendar(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.box(PALETTE.paperRed, 0.34, 0.5, 0.012, { z: -0.006 });
    prop.box('#7FB9A0', 0.28, 0.2, 0.008, { y: 0.26, z: -0.014 });
    prop.box('#E9C46A', 0.09, 0.09, 0.006, { x: 0.05, y: 0.34, z: -0.019 });
    prop.box(PALETTE.wallWhite, 0.2, 0.2, 0.024, { y: 0.03, z: -0.02 });
    prop.box('#D8432F', 0.08, 0.11, 0.004, { y: 0.08, z: -0.034 });
  });
}

/** Na's map of the hamlet, as far as she has got: lanes, a river, and a cross for every find. */
export function addVillageMap(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.box('#F2E6C2', 0.92, 0.62, 0.01, { z: -0.005 });
    const line = (color: string, long: number, x: number, y: number, turn: number): void => {
      const stroke = new BoxGeometry(long, 0.022, 0.004).rotateZ(turn);
      prop.shape(stroke, color, { x, y, z: -0.013 });
    };
    line('#5FA2C9', 0.58, -0.36, 0.31, Math.PI / 2 - 0.12);
    line('#B4794A', 0.6, 0.06, 0.2, 0.03);
    line('#B4794A', 0.42, 0.12, 0.34, Math.PI / 2);
    line('#B4794A', 0.34, 0.24, 0.44, -0.2);
    for (const [x, y] of [
      [0.32, 0.5],
      [-0.12, 0.12],
      [0.3, 0.12],
    ] as const)
      for (const turn of [-0.8, 0.8]) line('#D8432F', 0.09, x, y, turn);
    for (const [x, y, color] of [
      [-0.14, 0.42, '#6FA35A'],
      [0.02, 0.44, '#6FA35A'],
      [-0.12, 0.3, '#C9863B'],
      [0.2, 0.28, '#C9863B'],
    ] as const)
      prop.box(color, 0.07, 0.06, 0.004, { x, y, z: -0.013 });
    for (const x of [-0.42, 0.42])
      prop.box('#D8432F', 0.03, 0.03, 0.012, { x, y: 0.56, z: -0.016 });
  });
}

/** Three tyres and an inner tube on nails, ready for the next puncture. */
export function addHangingTyres(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    for (const [x, y, radius, thick, color] of [
      [-0.55, 0, 0.31, 0.03, PALETTE.rubber],
      [0.05, 0.06, 0.31, 0.026, PALETTE.gateCharcoal],
      [0.62, 0.02, 0.27, 0.02, '#B4453A'],
    ] as const) {
      prop.shape(new TorusGeometry(radius, thick, 6, 26), color, { x, y, z: -0.05 });
      prop.shape(tube([x, y + radius, 0], [x, y + radius + 0.02, -0.1], 0.012, 5), PALETTE.steel);
    }
  });
}

/** An open box of tools: spanners, a hammer, a tin of patches. Its long side lies along X. */
export function addToolBox(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(0.56, 0.3, 0.3);
    prop.box('#2F6F9F', 0.56, 0.2, 0.3, {});
    prop.box(PALETTE.gateCharcoal, 0.5, 0.01, 0.24, { y: 0.196 });
    prop.shape(tube([-0.26, 0.2, 0], [-0.26, 0.36, 0], 0.012, 5), PALETTE.steel);
    prop.shape(tube([0.26, 0.2, 0], [0.26, 0.36, 0], 0.012, 5), PALETTE.steel);
    prop.shape(tube([-0.27, 0.36, 0], [0.27, 0.36, 0], 0.018, 6), PALETTE.wood);
    for (const [x, z, turn] of [
      [-0.12, 0.05, 0.3],
      [0.02, -0.04, -0.25],
      [0.14, 0.05, 0.5],
    ] as const)
      prop.shape(new BoxGeometry(0.26, 0.02, 0.035).rotateY(turn), PALETTE.steel, {
        x,
        y: 0.215,
        z,
      });
    prop.cylinder(PALETTE.gold, 0.045, 0.05, { x: -0.17, y: 0.2, z: -0.08, sides: 12 });
  });
}

/** Bình hoa: a glazed vase with flowers of the season, to stand on something. */
export function addFlowerVase(
  world: WorldBuilder,
  { bloom, ...origin }: Offset & { readonly bloom: string },
): void {
  world.place(origin, (prop) => {
    const vase = turned(
      [
        [0.045, 0],
        [0.075, 0.07],
        [0.07, 0.13],
        [0.03, 0.2],
        [0.045, 0.24],
      ],
      12,
    );
    prop.shape(vase, '#3F7FB5');
    for (let stem = 0; stem < 6; stem += 1) {
      const angle = stem * 2.4;
      const out = 0.05 + (stem % 3) * 0.035;
      const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out];
      const high = 0.46 - (stem % 3) * 0.055;
      prop.shape(tube([0, 0.2, 0], [x, high, z], 0.006, 4), PALETTE.leafGreen);
      prop.shape(new IcosahedronGeometry(0.042, 1).scale(1, 0.72, 1), bloom, { x, y: high, z });
      prop.shape(new IcosahedronGeometry(0.015, 0), PALETTE.gold, { x, y: high + 0.03, z });
    }
  });
}

const SACK = [
  [0.2, 0],
  [0.25, 0.08],
  [0.24, 0.32],
  [0.17, 0.42],
  [0.2, 0.47],
  [0.17, 0.47],
  [0, 0.4],
] as const;

/** Bao gạo: a sack that stands open, full to the brim. */
export function addSack(
  world: WorldBuilder,
  { load, ...origin }: Offset & { readonly load: string },
): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(0.25, 0.47);
    prop.shape(turned(SACK, 11), '#D8C49A');
    prop.shape(new IcosahedronGeometry(0.17, 1).scale(1, 0.32, 1), load, { y: 0.43 });
  });
}
