import { SphereGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { shaded } from './loft';
import { tube, type Point } from './shapes';
import { addThatch } from './thatch';

/** Phao bơi: how far its tube lies from the middle, and how thick it is. */
export const SWIM_RING = { radius: 0.31, tube: 0.1 } as const;
const RING_ARCS = 8;
/** Pairs of colours that swim rings come in. */
export const RING_COLORS = [
  [PALETTE.plasticRed, PALETTE.wallWhite],
  ['#F2B632', PALETTE.plasticBlue],
  ['#3FA7A0', '#F7D9E3'],
] as const;

/** The colours of the one that the player is lent, and how far above the hips one is worn. */
export const LENT_RING = RING_COLORS[0];
export const RING_WAIST = 0.1;

/** A swim ring, striped in two colours, flat in the plane of the water. */
export function swimRingParts([first, second]: RingColors): ColoredPart[] {
  const arc = (Math.PI * 2) / RING_ARCS;
  return Array.from({ length: RING_ARCS }, (_, index): ColoredPart => {
    const { radius, tube: thick } = SWIM_RING;
    const piece = new TorusGeometry(radius, thick, 7, 4, arc).rotateX(-Math.PI / 2);
    return { geometry: piece.rotateY(index * arc), color: index % 2 === 0 ? first : second };
  });
}

type RingColors = readonly [string, string];

/** One that lies flat, and one that hangs up, facing -Z. */
function layRing(prop: PropBuilder, colors: RingColors, at: Offset): void {
  for (const { geometry, color } of swimRingParts(colors)) prop.shape(geometry, color, at);
}
function hangRing(prop: PropBuilder, colors: RingColors, at: Offset): void {
  for (const { geometry, color } of swimRingParts(colors))
    prop.shape(geometry.rotateX(Math.PI / 2), color, at);
}

/** Giá phao: a rack with swim rings hanging on it, and a pile of them beside it. It faces -Z. */
export function addRingStand(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(2.7, 2.4, 0.3);
    for (const x of [-1.3, 1.3])
      prop.shape(tube([x, -0.3, 0], [x, 2.12, 0], 0.05, 6, 0.04), PALETTE.bambooOld);
    for (const y of [1.98, 1.06])
      prop.shape(tube([-1.42, y, 0], [1.42, y, 0], 0.035, 5), PALETTE.bambooOld);
    for (const [index, x] of [-0.88, 0, 0.88].entries()) {
      hangRing(prop, RING_COLORS[index % 3] ?? RING_COLORS[0], { x, y: 1.55, z: -0.12 });
      if (index !== 1)
        hangRing(prop, RING_COLORS[(index + 1) % 3] ?? RING_COLORS[0], { x, y: 0.62, z: -0.12 });
    }
    // The board says what it costs: nothing.
    prop.box(PALETTE.wood, 0.78, 0.36, 0.05, { y: 0.46, z: -0.03 }, 'wood');
    for (const [index, colors] of [RING_COLORS[1], RING_COLORS[2], RING_COLORS[0]].entries())
      layRing(prop, colors, { x: 1.95, y: 0.1 + index * 0.19, z: -0.1 + index * 0.03 });
    prop.solidCylinder(0.4, 0.6, { x: 1.95, z: -0.08 });
  });
}

/** Dù lá: a parasol of thatch on a trunk, with shade for two. */
export function addThatchedParasol(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(0.09, 2.4);
    prop.shape(tube([0, -0.2, 0], [0, 2.5, 0], 0.07, 7, 0.055), PALETTE.bark);
    const [ribs, reach, eaves, top] = [8, 1.55, 1.98, 2.62];
    for (let rib = 0; rib < ribs; rib += 1) {
      const angle = (rib / ribs) * Math.PI * 2;
      const end: Point = [
        Math.cos(angle) * reach * 0.86,
        eaves + 0.04,
        Math.sin(angle) * reach * 0.86,
      ];
      prop.shape(tube([0, top - 0.12, 0], end, 0.022, 4), PALETTE.bambooOld);
    }
    const half = reach * 0.86;
    const square = { minX: -half, maxX: half, halfZ: half };
    const roof = { ...square, rise: top - eaves, ridge: [-0.05, 0.05] } as const;
    addThatch(prop, roof, { y: eaves }, { hang: 0.16 });
  });
}

/** Chòi cứu hộ: a high chair on four legs under a small roof, with a ladder, for the lifeguard (-Z). */
export function addLookout(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(1.3, 3.1, 1.3);
    const seat = 1.5;
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const [foot, head]: readonly [Point, Point] = [
          [x * 0.66, -0.3, z * 0.66],
          [x * 0.5, 3.1, z * 0.5],
        ];
        prop.shape(tube(foot, head, 0.05, 6), PALETTE.wallWhite);
      }
    prop.box(PALETTE.wood, 1.2, 0.07, 1.2, { y: seat - 0.42 }, 'wood');
    prop.box(PALETTE.plasticRed, 0.72, 0.06, 0.5, { y: seat - 0.02, z: 0.1 });
    prop.box(PALETTE.plasticRed, 0.72, 0.6, 0.06, { y: seat + 0.08, z: 0.36 });
    for (const x of [-0.33, 0.33])
      prop.box(PALETTE.woodDark, 0.05, 0.38, 0.4, { x, y: seat - 0.38, z: 0.12 }, 'wood');
    for (let rung = 0; rung < 4; rung += 1)
      prop.shape(
        tube([-0.3, 0.16 + rung * 0.28, -0.62], [0.3, 0.16 + rung * 0.28, -0.62], 0.024, 5),
        PALETTE.wood,
      );
    for (const x of [-0.3, 0.3])
      prop.shape(tube([x, -0.2, -0.66], [x, seat - 0.35, -0.6], 0.03, 5), PALETTE.wood);
    // The roof, and the flag that says that one may bathe.
    prop.box(PALETTE.plasticRed, 1.5, 0.06, 1.5, { y: 3.1 });
    prop.box(PALETTE.wallWhite, 1.5, 0.05, 0.5, { y: 3.15 });
    prop.shape(tube([0.7, 3.05, 0.7], [0.7, 4.35, 0.7], 0.022, 5), PALETTE.steel);
    prop.box('#3FA35B', 0.02, 0.42, 0.62, { x: 0.7, y: 3.9, z: 1.02 });
    hangRing(prop, RING_COLORS[0], { x: 0, y: 1.0, z: -0.72 });
  });
}

/** Lưới bóng chuyền: two poles and a net across the sand, along X. It blocks the way under it. */
export function addBeachNet(
  world: WorldBuilder,
  { length = 6.4, ...origin }: Offset & { readonly length?: number },
): void {
  world.place(origin, (prop) => {
    const [half, top, low] = [length / 2, 1.9, 1.1];
    prop.solidBox(length, 2.8, 0.1);
    for (const side of [-1, 1]) {
      const x = side * half;
      prop.solidCylinder(0.07, 2.8, { x });
      prop.shape(tube([x, -0.3, 0], [x, top + 0.12, 0], 0.05, 6), PALETTE.steel);
      prop.shape(tube([x, top, 0], [x + side * 0.9, 0, 0], 0.012, 3), PALETTE.sunlitCream);
    }
    for (const y of [top, low]) prop.box(PALETTE.wallWhite, length, 0.07, 0.02, { y: y - 0.035 });
    const [across, down] = [Math.round(length / 0.27), 3];
    for (let cord = 1; cord < across; cord += 1) {
      const x = -half + (cord / across) * length;
      prop.shape(tube([x, low, 0], [x, top, 0], 0.007, 3), PALETTE.wallWhite);
    }
    for (let cord = 1; cord <= down; cord += 1) {
      const y = low + (cord / (down + 1)) * (top - low);
      prop.shape(tube([-half, y, 0], [half, y, 0], 0.007, 3), PALETTE.wallWhite);
    }
  });
}

/** Quả bóng nhựa: a light ball in bright gores, round its middle. */
export function beachBallParts(): ColoredPart[] {
  const colors = [PALETTE.plasticRed, PALETTE.wallWhite, '#F2B632', PALETTE.wallWhite] as const;
  const gores = 8;
  const wide = (Math.PI * 2) / gores;
  return Array.from({ length: gores }, (_, gore) => ({
    geometry: new SphereGeometry(0.19, 2, 9, gore * wide, wide),
    color: colors[gore % 4] ?? colors[0],
  }));
}

/** Nhà thay đồ: a row of bamboo cubicles with cloth for doors, and a shower beside them (-Z). */
export function addChangingHuts(world: WorldBuilder, origin: Offset): void {
  const [cells, wide, deep, tall] = [3, 1.15, 1.2, 2.05];
  const cloth = [PALETTE.plasticBlue, '#E58A9B', '#F2B632'] as const;
  world.place(origin, (prop) => {
    const width = cells * wide;
    prop.solidBox(width + 0.1, 2.5, deep + 0.1);
    for (let post = 0; post <= cells; post += 1)
      for (const z of [-deep / 2, deep / 2]) {
        const x = -width / 2 + post * wide;
        prop.shape(tube([x, -0.2, z], [x, tall + 0.05, z], 0.045, 6), PALETTE.bambooOld);
      }
    // Walls of split bamboo, upright, side by side.
    const slats = (from: Point, to: Point): void => {
      const count = Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.1);
      for (let slat = 0; slat <= count; slat += 1) {
        const share = slat / count;
        const [x, z] = [from[0] + (to[0] - from[0]) * share, from[2] + (to[2] - from[2]) * share];
        const color = slat % 3 === 0 ? PALETTE.bambooOld : PALETTE.straw;
        prop.cylinder(color, 0.05, tall - 0.3 + (slat % 2) * 0.05, { x, y: 0.12, z, sides: 5 });
      }
    };
    slats([-width / 2, 0, deep / 2], [width / 2, 0, deep / 2]);
    for (let wall = 0; wall <= cells; wall += 1) {
      const x = -width / 2 + wall * wide;
      slats([x, 0, -deep / 2], [x, 0, deep / 2]);
    }
    cloth.forEach((color, cell) => {
      const x = -width / 2 + (cell + 0.5) * wide;
      const [folds, drop] = [6, 1.45];
      for (let fold = 0; fold < folds; fold += 1) {
        const at = { x: x + ((fold + 0.5) / folds - 0.5) * (wide - 0.1), y: 0.38 };
        const hang = shaded(
          tube([0, 0, 0], [0, drop, 0], 0.095, 6),
          ({ y }) => 0.84 + (y / drop) * 0.2 + (fold % 2) * 0.07,
        );
        prop.shape(hang.scale(1, 1, 0.42), color, { ...at, z: -deep / 2 });
      }
    });
    const [halfX, halfZ] = [width / 2 + 0.35, deep / 2 + 0.4];
    const ridge = [-width / 2 + 0.3, width / 2 - 0.3] as const;
    const roof = { minX: -halfX, maxX: halfX, halfZ, rise: 0.66, ridge };
    addThatch(prop, roof, { y: tall }, { hang: 0.12 });
    // The shower: a pipe with a rose, over a few slabs, and a jar to scoop from.
    const x = width / 2 + 1.1;
    prop.shape(tube([x, 0, 0.3], [x, 2.25, 0.3], 0.035, 6), PALETTE.steel);
    prop.shape(tube([x, 2.25, 0.3], [x, 2.18, -0.12], 0.028, 5), PALETTE.steel);
    prop.cylinder(PALETTE.steel, 0.1, 0.06, { x, y: 2.1, z: -0.14, topRadius: 0.04, sides: 9 });
    prop.solidCylinder(0.06, 2.4, { x, z: 0.3 });
    prop.box(PALETTE.stone, 1.1, 0.06, 1.1, { x, z: -0.1 });
  });
}
