import { CylinderGeometry, SphereGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { tube } from './shapes';

/** Bàn học: the desk seen from above, its front towards -Z, and how high its top is. */
export const STUDY_DESK = { width: 1.02, depth: 0.5, height: 0.66 } as const;
const BOOKS = [
  { color: '#C9563C', width: 0.045, height: 0.21 },
  { color: '#3F7FB5', width: 0.035, height: 0.19 },
  { color: '#E0B050', width: 0.05, height: 0.22 },
  { color: '#4F8F6A', width: 0.03, height: 0.18 },
  { color: '#8A5A9A', width: 0.04, height: 0.2 },
] as const;

/** A small desk with schoolbooks, pencils, a lamp and an open exercise book, and a stool at it. */
export function addStudyDesk(world: WorldBuilder, origin: Offset): void {
  const { width, depth, height } = STUDY_DESK;
  world.place(origin, (prop) => {
    prop.solidBox(width, height + 0.2, depth);
    prop.box(PALETTE.wood, width, 0.045, depth, { y: height - 0.045 }, 'wood');
    prop.box(PALETTE.woodDark, width - 0.1, 0.12, 0.03, {
      y: height - 0.165,
      z: -depth / 2 + 0.05,
    });
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        prop.box(PALETTE.woodDark, 0.05, height - 0.045, 0.05, {
          x: side * (width / 2 - 0.05),
          z: end * (depth / 2 - 0.05),
        });
    let x = -width / 2 + 0.07;
    for (const { color, width: thick, height: tall } of BOOKS) {
      prop.box(color, thick, tall, 0.15, { x: x + thick / 2, y: height, z: depth / 2 - 0.1 });
      x += thick + 0.004;
    }
    // An exercise book lies open, with a line of ink on either page.
    for (const side of [-1, 1]) {
      const page = { x: 0.06 + side * 0.082, y: height, z: -0.07 };
      prop.box(PALETTE.wallWhite, 0.16, 0.012, 0.22, page);
      for (const line of [-0.06, -0.02, 0.02])
        prop.box('#5B7FB4', 0.11, 0.003, 0.008, { ...page, y: height + 0.012, z: page.z + line });
    }
    const pot = { x: 0.2, y: height, z: 0.13 };
    prop.cylinder(PALETTE.accentTurquoise, 0.038, 0.09, { ...pot, sides: 9 });
    for (const [lean, color] of [
      [-0.03, PALETTE.gold],
      [0.02, PALETTE.plasticRed],
      [0.035, PALETTE.plasticBlue],
    ] as const)
      prop.shape(tube([0, 0.05, 0], [lean, 0.18, lean / 2], 0.007, 5), color, pot);
    // Đèn học: a foot, a neck that bends over the page, and a shade.
    const lamp = { x: 0.4, y: height, z: 0.12 };
    prop.cylinder(PALETTE.plasticRed, 0.065, 0.022, { ...lamp, sides: 11 });
    prop.shape(tube([0, 0.02, 0], [0.02, 0.24, 0.02], 0.011, 5), PALETTE.steel, lamp);
    prop.shape(tube([0.02, 0.24, 0.02], [-0.11, 0.33, -0.07], 0.011, 5), PALETTE.steel, lamp);
    const shade = new CylinderGeometry(0.03, 0.085, 0.1, 12, 1).rotateZ(-0.35).rotateX(-0.2);
    prop.shape(shade, PALETTE.plasticRed, { x: lamp.x - 0.13, y: height + 0.31, z: lamp.z - 0.08 });
    const bulb = new SphereGeometry(0.035, 8, 6);
    prop.shape(bulb, '#FFF2C4', { x: lamp.x - 0.145, y: height + 0.262, z: lamp.z - 0.09 });

    const stool = { x: 0.04, z: -depth / 2 - 0.26 };
    prop.solidBox(0.32, 0.38, 0.32, stool);
    prop.box(PALETTE.plasticBlue, 0.32, 0.05, 0.32, { ...stool, y: 0.33 });
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        prop.box(PALETTE.plasticBlue, 0.045, 0.33, 0.045, {
          x: stool.x + side * 0.12,
          z: stool.z + end * 0.12,
        });
  });
}
