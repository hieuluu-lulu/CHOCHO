import { CylinderGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyRidgeUv } from '../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { createPitchedRoof, type RoofPlan } from './countryParts';
import { addLettering } from './lettering';
import { HEAPS, lump, type VendorGoods } from './streetLife';
import { tube, turned } from './shapes';

/** The hall seen from above; its front, with the clock, looks towards -Z. */
export const MARKET_HALL = { width: 25, depth: 11.6, floor: 0.12 } as const;
const EAVES = 3.5;
/** Rows of pillars, across the hall; and the pillars of a row, along it. */
const ROWS = [-5.3, 5.3] as const;
const PILLARS = [-12, -7.2, -2.4, 2.4, 7.2, 12] as const;
/** The counters: how far from the middle they stand, and where along the hall. */
export const COUNTERS = { z: 2.55, x: [-9.6, -4.8, 4.8, 9.6], width: 3.6, depth: 1 } as const;
const COUNTER_HEIGHT = 0.8;
const PORCH = { half: 2.1, z: -6.9, top: 6 } as const;
const WALL = '#F1CE77';

/**
 * Nhà lồng chợ: the covered hall of a market. Two rows of tiled counters face each other across
 * its middle, under a tiled roof on pillars with a raised second roof that lets the smoke out,
 * and over its entrance a stubby tower with a clock that has been wrong for years. Open on all
 * sides: one walks through it in every direction.
 */
export function addMarketHall(
  world: WorldBuilder,
  { name, ...origin }: Offset & { readonly name: string },
): void {
  world.place(origin, (prop) => {
    const { width, depth, floor } = MARKET_HALL;
    prop.solidBox(width, floor, depth);
    prop.box(PALETTE.stone, width, floor, depth, {}, 'plaster');
    prop.box('#C9785A', width - 0.5, 0.012, depth - 0.5, { y: floor });
    for (const z of ROWS) for (const x of PILLARS) addPillar(prop, x, z);
    addRoofs(prop);
    addPorch(prop, name);
    // Lamps with enamel shades over both rows of counters.
    for (const x of COUNTERS.x)
      for (const z of [-COUNTERS.z, COUNTERS.z]) {
        prop.shape(tube([x, 2.5, z], [x, 3.7, z], 0.012, 3), PALETTE.gateCharcoal);
        prop.shape(new CylinderGeometry(0.05, 0.26, 0.16, 9, 1), PALETTE.turquoiseDeep, {
          x,
          y: 2.42,
          z,
        });
        prop.shape(lump(0.07), '#FFF1C4', { x, y: 2.32, z });
        prop.glow({ x, y: 2.3, z });
        prop.pool(2.6, { x, y: floor + 0.01, z });
      }
  });
}

function addPillar(prop: PropBuilder, x: number, z: number): void {
  prop.solidBox(0.36, EAVES, 0.36, { x, z });
  prop.box(WALL, 0.34, EAVES, 0.34, { x, z }, 'plaster');
  prop.box(PALETTE.turquoiseDeep, 0.4, 0.7, 0.4, { x, z }, 'plaster');
  prop.box(PALETTE.wallWhite, 0.5, 0.14, 0.5, { x, y: EAVES - 0.3, z }, 'plaster');
}

function addRoofs(prop: PropBuilder): void {
  const { width, depth } = MARKET_HALL;
  const [halfX, halfZ] = [width / 2 + 0.9, depth / 2 + 0.9];
  const roof = (plan: RoofPlan, y: number): void => {
    const shape = createPitchedRoof(plan);
    applyRidgeUv(shape, 'x');
    prop.shape(shape, PALETTE.white, { y }, 'roof');
  };
  for (const z of ROWS)
    prop.box(PALETTE.wallWhite, width, 0.26, 0.3, { y: EAVES - 0.16, z }, 'plaster');
  roof({ minX: -halfX, maxX: halfX, halfZ, rise: 2.3, ridge: [-halfX + 5, halfX - 5] }, EAVES);
  // The raised part: a band of slats, and a small roof of its own.
  prop.box(PALETTE.wallWhite, 13.4, 0.75, 2.6, { y: EAVES + 1.45 }, 'plaster');
  for (const side of [-1, 1])
    for (let slat = 0; slat < 11; slat += 1)
      prop.box(PALETTE.shutter, 0.8, 0.42, 0.04, {
        x: (slat - 5) * 1.17,
        y: EAVES + 1.72,
        z: side * 1.31,
      });
  roof({ minX: -7.6, maxX: 7.6, halfZ: 2.1, rise: 0.95, ridge: [-6.4, 6.4] }, EAVES + 2.2);
  prop.box(PALETTE.roofDark, 12.8, 0.1, 0.18, { y: EAVES + 3.1 });
  // Nobody gets up there.
  prop.solidBox(halfX * 2, 3.2, halfZ * 2, { y: EAVES - 0.1 });
}

/** The entrance: an arch between two stout pillars, the name, and the clock over it. */
function addPorch(prop: PropBuilder, name: string): void {
  const { half, z, top } = PORCH;
  for (const side of [-1, 1]) {
    prop.solidBox(0.7, top, 0.7, { x: side * half, z });
    prop.box(WALL, 0.66, top - 0.4, 0.66, { x: side * half, z }, 'plaster');
    prop.box(PALETTE.turquoiseDeep, 0.76, 0.8, 0.76, { x: side * half, z }, 'plaster');
    prop.box(PALETTE.wallWhite, 0.84, 0.16, 0.84, { x: side * half, y: 2.9, z }, 'plaster');
  }
  const board = { y: 3.05, z };
  prop.solidBox(half * 2 + 3.4, 5, 0.9, { y: 2.95, z });
  prop.box(PALETTE.paperRed, half * 2 + 3.4, 0.86, 0.72, board);
  prop.box(PALETTE.gold, half * 2 + 3.6, 0.08, 0.8, { ...board, y: 3.0 });
  prop.box(PALETTE.gold, half * 2 + 3.6, 0.08, 0.8, { ...board, y: 3.9 });
  addLettering(prop, name, {
    x: 0,
    y: 3.26,
    z: z - 0.37,
    height: 0.4,
    color: PALETTE.gold,
    depth: 0.05,
  });
  prop.box(WALL, half * 2 + 0.2, 2.1, 0.8, { y: 3.98, z }, 'plaster');
  prop.box(PALETTE.wallWhite, half * 2 + 0.6, 0.16, 1.05, { y: 6.05, z }, 'plaster');
  const face = new CylinderGeometry(0.66, 0.66, 0.08, 20).rotateX(Math.PI / 2);
  prop.shape(face, PALETTE.wallWhite, { y: 5.02, z: z - 0.42 });
  const rim = new TorusGeometry(0.66, 0.06, 5, 20);
  prop.shape(rim, PALETTE.turquoiseDeep, { y: 5.02, z: z - 0.46 });
  for (let hour = 0; hour < 12; hour += 1) {
    const angle = (hour * Math.PI) / 6;
    prop.box(PALETTE.gateCharcoal, 0.05, 0.05, 0.02, {
      x: Math.sin(angle) * 0.52,
      y: 5.0 + Math.cos(angle) * 0.52,
      z: z - 0.47,
    });
  }
  prop.shape(tube([0, 5.02, z - 0.49], [-0.24, 5.24, z - 0.49], 0.025, 4), PALETTE.gateCharcoal);
  prop.shape(tube([0, 5.02, z - 0.49], [0.1, 5.46, z - 0.49], 0.018, 4), PALETTE.paperRed);
  const roof = createPitchedRoof({
    minX: -half - 0.7,
    maxX: half + 0.7,
    halfZ: 0.95,
    rise: 0.9,
    ridge: [-half + 0.6, half - 0.6],
  });
  applyRidgeUv(roof, 'x');
  prop.shape(roof, PALETTE.white, { y: 6.2, z }, 'roof');
}

/**
 * A tiled counter with what is sold on it, for a hall: open towards -Z, where the customers are.
 * Whoever sells stands behind it, a meter from its middle.
 */
export function addCounter(
  world: WorldBuilder,
  { goods, ...origin }: Offset & { readonly goods: VendorGoods },
): void {
  world.place(origin, (prop) => {
    const { width, depth } = COUNTERS;
    const height = COUNTER_HEIGHT;
    prop.solidBox(width, height, depth);
    prop.box('#EDE7D8', width, height - 0.06, depth, {}, 'plaster');
    prop.box(PALETTE.accentTurquoise, width + 0.02, 0.14, depth + 0.02, { y: 0.5 });
    prop.box(PALETTE.steel, width + 0.1, 0.06, depth + 0.1, { y: height - 0.06 });
    [...HEAPS[goods], ...HEAPS[goods].slice(0, 1)].forEach(([tone, size], index) => {
      const x = (index - 1.5) * 0.82;
      const z = -0.12 + (index % 2) * 0.08;
      const tray = turned(
        [
          [0.24, 0],
          [0.35, 0.13],
          [0.32, 0.14],
        ],
        8,
      );
      prop.shape(tray, index % 2 ? PALETTE.straw : PALETTE.bambooOld, { x, y: height, z });
      for (let piece = 0; piece < 9; piece += 1) {
        const [angle, inner] = [piece * 2.4, piece < 2];
        const reach = inner ? 0.05 : 0.2;
        const long = goods === 'fish' || goods === 'bread';
        prop.shape(long ? lump(size * 0.55, size * 0.5, size * 1.5) : lump(size), tone, {
          x: x + Math.cos(angle) * reach,
          y: height + 0.13 + (inner ? size * 0.9 : size * 0.3),
          z: z + Math.sin(angle) * reach,
        });
      }
    });
    // A pair of scales, and a stool for whoever sells.
    prop.box(PALETTE.plasticBlue, 0.2, 0.16, 0.2, { x: 1.62, y: height, z: 0.18 });
    prop.cylinder(PALETTE.steel, 0.16, 0.02, { x: 1.62, y: height + 0.2, z: 0.18, sides: 9 });
  });
}
