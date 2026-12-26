import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { glowing } from './altarWare';
import { blockUp } from './homeFurniture';
import { faceted, tube, turned } from './shapes';

/** The bench of bricks that one cooks on, seen from above; the fire is under its left half. */
export const HEARTH = { width: 1.56, depth: 0.62, height: 0.7 } as const;
/** Chạn: the cupboard for bowls and leftovers, that no cat gets into. */
export const DISH_CUPBOARD = { width: 0.92, depth: 0.42, height: 1.62 } as const;
const SOOT = '#3B332E';
const ALUMINIUM = '#C6CBCB';
const HOB = 0.36;

/**
 * Bếp củi: a hearth of bricks against the wall. A pot of rice stands over the fire, a kettle next
 * to it, firewood lies ready underneath, and ladles and a pan hang above. Its front is towards -Z.
 */
export function addHearth(world: WorldBuilder, origin: Offset): void {
  const { width, depth, height } = HEARTH;
  world.place(origin, (prop) => {
    blockUp(prop, width, height, depth);
    const front = -depth / 2;
    const thick = 0.12;
    // A bench on three feet of brick, with a slab on top.
    for (const x of [-width / 2 + thick / 2, 0.02, width / 2 - thick / 2])
      prop.box(PALETTE.white, thick, height - 0.07, depth - 0.02, { x }, 'brick');
    prop.box(PALETTE.concrete, width, 0.07, depth, { y: height - 0.07 }, 'plaster');
    prop.box(SOOT, width - 0.1, height - 0.07, 0.03, { z: depth / 2 - 0.03 });
    addFire(prop, { x: -HOB, y: 0, z: front + 0.2 });
    addWood(prop, { x: HOB + 0.02, z: front + 0.26 });
    // A tripod of iron with the pot on it, and the kettle on the warm end of the slab.
    addRicePot(prop, { x: -HOB, y: height, z: 0 });
    addKettle(prop, { x: HOB, y: height, z: 0.03 });
    addRack(prop, { y: 1.46, z: depth / 2 - 0.03 });
  });
}

/** Embers under crossed sticks. */
function addFire(prop: PropBuilder, { x, y, z }: Required<Omit<Offset, 'yaw'>>): void {
  prop.shape(new CylinderGeometry(0.2, 0.24, 0.05, 9), SOOT, { x, y: y + 0.025, z });
  for (const [turn, color] of [
    [0.4, PALETTE.wood],
    [1.6, PALETTE.bark],
    [2.7, PALETTE.woodDark],
  ] as const) {
    const [dx, dz] = [Math.cos(turn) * 0.23, Math.sin(turn) * 0.23];
    prop.shape(tube([-dx, 0.06, -dz], [dx, 0.1, dz], 0.028, 5), color, { x, y, z });
  }
  const flame = turned(
    [
      [0, 0],
      [0.09, 0.05],
      [0.06, 0.16],
      [0, 0.29],
    ],
    6,
  );
  prop.shape(glowing(faceted(flame), 0.9), '#F39A2D', { x, y: y + 0.07, z });
}

/** Split logs, two rows of them, their ends to the front. */
function addWood(prop: PropBuilder, { x, z }: { readonly x: number; readonly z: number }): void {
  const colors = [PALETTE.wood, PALETTE.bark, PALETTE.woodDark] as const;
  for (const [row, logs] of [4, 3, 2].entries())
    for (let log = 0; log < logs; log += 1) {
      const end = new CylinderGeometry(0.068, 0.068, 0.42, 6).rotateX(Math.PI / 2);
      prop.shape(end, colors[(row + log) % 3] ?? PALETTE.wood, {
        x: x + (log - (logs - 1) / 2) * 0.14,
        y: 0.07 + row * 0.125,
        z,
      });
    }
}

function addRicePot(prop: PropBuilder, { x, y, z }: Required<Omit<Offset, 'yaw'>>): void {
  for (const leg of [0, 1, 2]) {
    const angle = (leg / 3) * Math.PI * 2 + 0.5;
    const [dx, dz] = [Math.cos(angle) * 0.15, Math.sin(angle) * 0.15];
    prop.shape(tube([dx, 0, dz], [dx, 0.1, dz], 0.012, 4), SOOT, { x, y, z });
  }
  prop.shape(new TorusGeometry(0.15, 0.012, 5, 14).rotateX(Math.PI / 2), SOOT, {
    x,
    y: y + 0.1,
    z,
  });
  const pot = turned(
    [
      [0, 0.1],
      [0.15, 0.11],
      [0.19, 0.2],
      [0.185, 0.3],
      [0.21, 0.31],
      [0.19, 0.34],
      [0.03, 0.375],
      [0, 0.375],
    ],
    12,
  );
  prop.shape(pot, SOOT, { x, y, z });
  prop.shape(new SphereGeometry(0.026, 7, 5), PALETTE.woodDark, { x, y: y + 0.392, z });
  for (const side of [-1, 1])
    prop.shape(new TorusGeometry(0.035, 0.009, 4, 9), SOOT, {
      x: x + side * 0.215,
      y: y + 0.27,
      z,
    });
}

function addKettle(prop: PropBuilder, { x, y, z }: Required<Omit<Offset, 'yaw'>>): void {
  const body = turned(
    [
      [0, 0],
      [0.12, 0],
      [0.14, 0.06],
      [0.1, 0.16],
      [0.045, 0.19],
      [0, 0.2],
    ],
    11,
  );
  prop.shape(body, ALUMINIUM, { x, y, z });
  prop.shape(tube([-0.1, 0.07, 0], [-0.21, 0.17, 0], 0.022, 6, 0.014), ALUMINIUM, { x, y, z });
  prop.shape(new TorusGeometry(0.105, 0.011, 5, 12, Math.PI), PALETTE.rubber, {
    x,
    y: y + 0.15,
    z,
  });
  prop.shape(new SphereGeometry(0.02, 6, 5), PALETTE.rubber, { x, y: y + 0.21, z });
}

/** What hangs on the wall over the hearth: a pan, a chopping board and two ladles. */
function addRack(prop: PropBuilder, { y, z }: { readonly y: number; readonly z: number }): void {
  prop.box(PALETTE.woodDark, 1.36, 0.06, 0.03, { y, z }, 'wood');
  const face = z - 0.05;
  const pan = new CylinderGeometry(0.17, 0.13, 0.05, 14).rotateX(Math.PI / 2);
  prop.shape(pan, SOOT, { x: -0.46, y: y - 0.3, z: face });
  prop.box(SOOT, 0.035, 0.2, 0.02, { x: -0.46, y: y - 0.17, z: face });
  const board = new CylinderGeometry(0.16, 0.16, 0.035, 14).rotateX(Math.PI / 2);
  prop.shape(board, PALETTE.wood, { x: -0.04, y: y - 0.2, z: face });
  for (const [x, color] of [
    [0.28, ALUMINIUM],
    [0.46, PALETTE.wood],
  ] as const) {
    prop.shape(tube([x, y, face], [x, y - 0.3, face], 0.011, 5), color);
    prop.shape(new SphereGeometry(0.05, 9, 6).scale(1, 1, 0.55), color, {
      x,
      y: y - 0.33,
      z: face,
    });
  }
}

/** Bowls upside down in stacks, plates on edge, and behind the bars what is left of dinner. */
export function addDishCupboard(world: WorldBuilder, origin: Offset): void {
  const { width, depth, height } = DISH_CUPBOARD;
  world.place(origin, (prop) => {
    blockUp(prop, width, height, depth);
    const [front, half] = [-depth / 2, width / 2];
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        prop.box(PALETTE.wood, 0.05, height, 0.05, {
          x: side * (half - 0.025),
          z: end * (depth / 2 - 0.025),
        });
    for (const y of [0.16, 0.8, 1.2, height - 0.04])
      prop.box(PALETTE.woodDark, width, 0.035, depth, { y }, 'wood');
    // The lower half is shut: two doors of upright bars before the dark inside.
    prop.box(PALETTE.soil, width - 0.1, 0.6, 0.02, { y: 0.19, z: front + 0.05 });
    for (let bar = 0; bar < 11; bar += 1)
      prop.box(PALETTE.wood, 0.026, 0.6, 0.022, {
        x: (bar / 10 - 0.5) * (width - 0.12),
        y: 0.19,
        z: front + 0.02,
      });
    prop.box(PALETTE.woodDark, 0.06, 0.62, 0.035, { y: 0.18, z: front + 0.014 }, 'wood');
    prop.box(PALETTE.wood, width - 0.08, height - 0.86, 0.02, { y: 0.82, z: depth / 2 - 0.02 });
    for (const [x, count] of [
      [-0.3, 4],
      [-0.12, 3],
      [0.06, 5],
    ] as const)
      for (let bowl = 0; bowl < count; bowl += 1) {
        const y = 0.835 + bowl * 0.035;
        prop.cylinder(bowl % 2 === 0 ? PALETTE.wallWhite : '#8FB6C9', 0.07, 0.05, {
          x,
          y,
          topRadius: 0.035,
          sides: 10,
        });
      }
    for (let plate = 0; plate < 5; plate += 1) {
      const disc = new CylinderGeometry(0.12, 0.12, 0.014, 14).rotateZ(Math.PI / 2 - 0.22);
      const color = plate % 2 === 0 ? PALETTE.wallWhite : '#E7D9BE';
      prop.shape(disc, color, { x: 0.22 + plate * 0.036, y: 0.955 });
    }
    // Fish sauce, salt and a jar of pickles on the shelf above.
    prop.cylinder('#8A3F1E', 0.036, 0.2, { x: -0.32, y: 1.235, sides: 9 });
    prop.cylinder(PALETTE.plasticRed, 0.018, 0.05, { x: -0.32, y: 1.435, sides: 7 });
    prop.cylinder(PALETTE.wallWhite, 0.055, 0.11, { x: -0.16, y: 1.235, sides: 10 });
    prop.cylinder('#B9C78A', 0.08, 0.17, { x: 0.06, y: 1.235, sides: 11 });
    prop.cylinder(PALETTE.plasticBlue, 0.084, 0.03, { x: 0.06, y: 1.405, sides: 11 });
    prop.cylinder(PALETTE.clayJar, 0.08, 0.13, { x: 0.29, y: 1.235, topRadius: 0.06, sides: 10 });
  });
}
