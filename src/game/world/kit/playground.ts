import { GOAL } from '../../../data/football';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { tube, type Point } from './shapes';

/** The net hangs this far below the top of the posts. */
const BAR = GOAL.height - 0.06;
/** What stands in the way of a net's slope: so many steps, too high to be climbed. */
const STEPS = 5;
const NET_TOP = 3.4;
/** Lime on grass: wide enough to be made out from the other goal. */
const LINE = 0.09;

/**
 * Khung thành tre: a football goal lashed together from bamboo, its mouth towards -Z. Its posts
 * and its net let nobody through, from in front or from behind; see `goalNet` for what the net
 * looks like.
 */
export function addBambooGoal(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const { width, height, depth, post } = GOAL;
    const half = width / 2;
    for (const side of [-1, 1]) {
      const x = side * half;
      prop.solidCylinder(0.09, height, { x });
      prop.shape(tube([x, 0, 0], [x, height, 0], post, 6), PALETTE.bambooOld);
      // A stay behind each post, and the lashing where they meet.
      prop.shape(tube([x, 0, depth], [x, height - 0.1, 0], 0.035, 5), PALETTE.bamboo);
      prop.cylinder(PALETTE.sunlitCream, post + 0.012, 0.1, { x, y: height - 0.16, sides: 6 });
      prop.barrierBox(0.08, NET_TOP, depth, { x, z: depth / 2 });
    }
    const bar: readonly [Point, Point] = [
      [-half - 0.12, BAR, 0],
      [half + 0.12, BAR, 0],
    ];
    prop.shape(tube(...bar, post, 6), PALETTE.bambooOld);
    prop.shape(tube([-half, 0.04, depth], [half, 0.04, depth], 0.03, 5), PALETTE.bamboo);
    // The slope of the net in steps: each begins where the net is, and nobody gets over it.
    for (let step = 0; step < STEPS; step += 1) {
      const [near, far] = [(step / STEPS) * depth, ((step + 1) / STEPS) * depth];
      const under = Math.max(BAR * (1 - far / depth) - 0.05, 0);
      prop.barrierBox(width, NET_TOP - under, far - near, { y: under, z: (near + far) / 2 });
    }
  });
}

/**
 * The net of a goal, knotted from old fishing line, in the goal's own coordinates: down from the
 * bar to the pole on the ground behind it, and closed at both sides.
 */
export function goalNet(): readonly ColoredPart[] {
  const { width, depth } = GOAL;
  const half = width / 2;
  const parts: ColoredPart[] = [];
  const cord = (from: Point, to: Point): void => {
    parts.push({ geometry: tube(from, to, 0.007, 3), color: PALETTE.wallWhite });
  };
  /** A spot on the slope, `down` of the way from the bar to the ground; it sags in the middle. */
  const at = (x: number, down: number): Point => [
    x,
    BAR * (1 - down) - Math.sin(down * Math.PI) * 0.12 + 0.05 * down,
    depth * down - Math.sin(down * Math.PI) * 0.05,
  ];
  const [columns, rows] = [15, 9];
  for (let row = 0; row < rows; row += 1) {
    const [from, to] = [row / rows, (row + 1) / rows];
    for (let column = 0; column <= columns; column += 1) {
      const x = -half + (column / columns) * width;
      cord(at(x, from), at(x, to));
      if (column < columns) cord(at(x, to), at(x + width / columns, to));
    }
    for (const x of [-half, half]) {
      const [, y, z] = at(x, to);
      if (row + 1 < rows) cord([x, y, 0], [x, y, z]);
    }
  }
  for (const x of [-half, half]) {
    for (const share of [0.25, 0.5, 0.75]) cord(at(x, share), [x, 0.03, depth * share]);
  }
  return parts;
}

/** The field in lime: its outline, the middle line with its circle, and a box before each goal. */
export function addPitchLines(
  world: WorldBuilder,
  {
    x,
    north,
    south,
    halfWidth,
  }: {
    readonly x: number;
    readonly north: number;
    readonly south: number;
    readonly halfWidth: number;
  },
): void {
  const middle = (north + south) / 2;
  world.place({ x, z: middle }, (prop) => {
    const half = (south - north) / 2;
    const lime = (width: number, depth: number, atX: number, atZ: number): void => {
      prop.box(PALETTE.wallWhite, width, 0.014, depth, { x: atX, z: atZ });
    };
    for (const side of [-1, 1]) {
      lime(LINE, half * 2, side * halfWidth, 0);
      lime(halfWidth * 2 + LINE, LINE, 0, side * half);
      // The box in front of the goal.
      const [reach, deep] = [GOAL.width / 2 + 1, 2.6];
      lime(reach * 2, LINE, 0, side * (half - deep));
      for (const edge of [-1, 1]) lime(LINE, deep, edge * reach, side * (half - deep / 2));
    }
    lime(halfWidth * 2, LINE, 0, 0);
    const [radius, pieces] = [1.7, 24];
    for (let piece = 0; piece < pieces; piece += 1) {
      const angle = (piece / pieces) * Math.PI * 2;
      prop.box(PALETTE.wallWhite, LINE, 0.014, (radius * Math.PI * 2) / pieces + 0.03, {
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        yaw: -angle,
      });
    }
  });
}
