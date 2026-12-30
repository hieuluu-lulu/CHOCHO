import { ConeGeometry, CylinderGeometry, IcosahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { basket, basketRim } from './basketWork';
import { FAIR_TABLE_TOP } from './fairTable';
import { lump } from './streetLife';
import { turned } from './shapes';

const FRAME = '#8A4B2C';

/** Tủ kính: a case of glass in a wooden frame, with cakes on two shelves. It looks along -Z. */
function addCase(prop: PropBuilder, x: number, z: number): void {
  const [wide, deep, tall] = [0.74, 0.36, 0.42];
  const y = FAIR_TABLE_TOP;
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      prop.box(FRAME, 0.026, tall, 0.026, { x: x + side * (wide / 2), y, z: z + end * (deep / 2) });
  for (const up of [0, tall * 0.48, tall])
    prop.box(up === tall ? FRAME : PALETTE.wood, wide + 0.03, 0.02, deep + 0.03, {
      x,
      y: y + up,
      z,
    });
  // The light on its panes.
  for (const [dx, high] of [
    [-0.2, 0.3],
    [-0.14, 0.2],
  ] as const)
    prop.box('#DCEBEA', 0.012, high, 0.004, { x: x + dx, y: y + 0.08, z: z - deep / 2 - 0.012 });
  // Bánh thuẫn below, gold and split on top; bánh ít above, in green leaves.
  for (let cake = 0; cake < 12; cake += 1) {
    const [column, row] = [cake % 6, Math.floor(cake / 6)];
    const at = { x: x - 0.29 + column * 0.115, z: z - 0.08 + row * 0.14 };
    prop.cylinder('#D98E32', 0.036, 0.034, { ...at, y: y + 0.02, topRadius: 0.05, sides: 8 });
    prop.shape(lump(0.044, 0.022, 0.044), '#F5C75B', { ...at, y: y + 0.058 });
    const leaf = { ...at, y: y + tall * 0.48 + 0.06, yaw: cake * 0.9 };
    const isGreen = (column + row) % 3 !== 0;
    prop.shape(new ConeGeometry(0.05, 0.085, 4), isGreen ? '#4C8A3C' : '#F4EBD6', leaf);
  }
}

/** Bánh tráng: crackers as large as plates, sprinkled with sesame, one behind the other in a basket. */
function addCrackers(prop: PropBuilder, x: number, z: number): void {
  const y = FAIR_TABLE_TOP;
  prop.shape(basket(0.2, 0.12, 12), PALETTE.straw, { x, y, z });
  prop.shape(basketRim(0.2, 0.12), PALETTE.strawShade, { x, y, z });
  for (let cracker = 0; cracker < 6; cracker += 1) {
    const at = {
      x: x + Math.sin(cracker * 2.1) * 0.014,
      y: y + 0.21,
      z: z - 0.1 + cracker * 0.042,
    };
    const disc = new CylinderGeometry(0.165, 0.165, 0.01, 14).rotateX(Math.PI / 2 - 0.24);
    prop.shape(disc, cracker % 2 ? '#EFD9A2' : '#E7C684', at);
    if (cracker > 0) continue;
    for (let seed = 0; seed < 14; seed += 1) {
      const [angle, out] = [seed * 2.4, 0.03 + (seed / 14) * 0.115];
      const up = Math.sin(angle) * out;
      prop.box('#3A2A1C', 0.012, 0.008, 0.005, {
        ...{ x: at.x + Math.cos(angle) * out, y: at.y + up, z: at.z - 0.009 - up * 0.24 },
      });
    }
  }
}

/** A clay stove full of embers, with a cracker over it that is just blowing up. */
function addStove(prop: PropBuilder, x: number, z: number): void {
  const y = FAIR_TABLE_TOP;
  prop.shape(
    turned(
      [
        [0.09, 0],
        [0.11, 0.03],
        [0.13, 0.15],
        [0.145, 0.17],
        [0.12, 0.17],
        [0.1, 0.11],
        [0, 0.11],
      ],
      12,
    ),
    '#B2623C',
    { x, y, z },
  );
  for (let ember = 0; ember < 7; ember += 1)
    prop.shape(
      new IcosahedronGeometry(0.03, 0),
      ember % 3 === 0 ? '#5A2A1E' : ember % 3 === 1 ? '#FF7A2A' : '#E8421E',
      { x: x + Math.cos(ember * 2.4) * 0.06, y: y + 0.125, z: z + Math.sin(ember * 2.4) * 0.06 },
    );
  for (const side of [-0.05, 0.05])
    prop.box(PALETTE.steel, 0.32, 0.008, 0.01, { x, y: y + 0.19, z: z + side });
  prop.shape(lump(0.15, 0.022, 0.15), '#F0D08A', { x, y: y + 0.215, z });
  prop.glow({ x, y: y + 0.17, z });
}

/** On the table of the other stall: a case of cakes, crackers over embers, and a jar of sweets. */
export function laySweets(prop: PropBuilder): void {
  const y = FAIR_TABLE_TOP;
  addCase(prop, -0.48, 0.03);
  addCrackers(prop, 0.38, 0.06);
  addStove(prop, 0.73, 0.04);
  // Kẹo kéo: a rope of pulled sugar with peanuts, on a board with a pair of scissors.
  prop.box(PALETTE.wood, 0.42, 0.02, 0.17, { x: 0.18, y, z: -0.24 }, 'wood');
  for (let piece = 0; piece < 5; piece += 1)
    prop.shape(lump(0.045, 0.026, 0.032), piece % 2 ? '#F8EBCB' : '#EFC98C', {
      ...{ x: 0.04 + piece * 0.066, y: y + 0.042, z: -0.24 + Math.sin(piece * 1.7) * 0.016 },
    });
  for (const side of [-1, 1])
    prop.box(PALETTE.gateCharcoal, 0.11, 0.008, 0.012, {
      ...{ x: 0.62, y: y + 0.004, z: -0.26 + side * 0.012, yaw: side * 0.16 },
    });
}
