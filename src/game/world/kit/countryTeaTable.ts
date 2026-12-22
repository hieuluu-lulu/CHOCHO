import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { faceted, tube, turned } from './shapes';

/** The table and the benches along its long sides, in the stall's coordinates. */
const TABLE = { x: -0.3, z: 0.3, width: 1.5, depth: 0.6, top: 0.5 };
/** The table blocks up to the top of the tea things on it. */
const TABLE_BLOCKS = 0.62;
const BENCH = { width: 1.7, depth: 0.3, top: 0.42, gap: 0.75 };
const JAR = { x: 1.5, z: 0.85, radius: 0.32, blocks: 0.78 };

/**
 * What stands inside the tea stall: a low table with a teapot, cups and a jar of sweets, a bench on
 * either side of it, a clay jar of water in the corner and a bamboo water pipe leaning beside it.
 */
export function addTeaStallFurniture(prop: PropBuilder): void {
  addTable(prop);
  for (const side of [-1, 1]) addBench(prop, TABLE.z + side * BENCH.gap);
  addWaterJar(prop);
  addWaterPipe(prop);
}

function addTable(prop: PropBuilder): void {
  const { x, z, width, depth, top } = TABLE;
  prop.solidBox(width, TABLE_BLOCKS, depth, { x, z });
  prop.box(PALETTE.wood, width, 0.05, depth, { x, y: top - 0.05, z }, 'wood');
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const leg = { x: x + end * (width / 2 - 0.08), z: z + side * (depth / 2 - 0.07) };
      prop.box(PALETTE.woodDark, 0.06, top - 0.05, 0.06, leg);
    }
  }

  // Teapot with a bamboo handle, on a tray with three cups.
  const pot = { x: x - 0.42, y: top, z };
  const body = turned(
    [
      [0, 0],
      [0.09, 0],
      [0.13, 0.06],
      [0.12, 0.12],
      [0.06, 0.16],
      [0, 0.17],
    ],
    8,
  );
  prop.shape(faceted(body), PALETTE.wallWhite, pot);
  prop.shape(
    tube([pot.x + 0.1, top + 0.07, z], [pot.x + 0.2, top + 0.14, z], 0.02, 4),
    PALETTE.wallWhite,
  );
  for (const side of [-1, 1]) {
    const handle = tube([pot.x + side * 0.1, top + 0.13, z], [pot.x, top + 0.22, z], 0.012, 4);
    prop.shape(handle, PALETTE.bambooOld);
  }
  prop.box(PALETTE.woodDark, 0.4, 0.015, 0.26, { x: x + 0.02, y: top, z: z - 0.04 });
  for (const [cupX, cupZ] of [
    [-0.1, -0.1],
    [0.03, 0.02],
    [0.14, -0.09],
  ] as const) {
    const cup = { x: x + cupX, y: top + 0.015, z: z + cupZ, topRadius: 0.038, sides: 6 };
    prop.cylinder(PALETTE.accentTurquoise, 0.028, 0.05, cup);
  }

  // A glass jar of peanut sweets under a red lid, and two rice cakes wrapped in leaves.
  const jar = { x: x + 0.45, z: z + 0.08, sides: 8 };
  prop.cylinder(PALETTE.steel, 0.08, 0.16, { ...jar, y: top });
  prop.cylinder(PALETTE.warningOrange, 0.07, 0.09, { ...jar, y: top + 0.005 });
  prop.cylinder(PALETTE.plasticRed, 0.085, 0.03, { ...jar, y: top + 0.16 });
  for (const [cakeX, cakeZ, yaw] of [
    [0.3, -0.16, 0.3],
    [0.56, -0.14, -0.5],
  ] as const) {
    prop.box(PALETTE.leafGreen, 0.12, 0.05, 0.12, { x: x + cakeX, y: top, z: z + cakeZ, yaw });
  }
}

/** Bamboo bench along X: a seat of split bamboo on four legs. */
function addBench(prop: PropBuilder, z: number): void {
  const { width, depth, top } = BENCH;
  const { x } = TABLE;
  prop.solidBox(width, top, depth, { x, z });
  prop.box(PALETTE.bambooOld, width, 0.04, depth - 0.04, { x, y: top - 0.04, z }, 'wood');
  for (const side of [-1, 1]) {
    const edge = z + side * (depth / 2 - 0.03);
    const rail = tube([x - width / 2, top - 0.05, edge], [x + width / 2, top - 0.05, edge], 0.03);
    prop.shape(rail, PALETTE.bamboo);
    for (const end of [-1, 1]) {
      const legX = x + end * (width / 2 - 0.12);
      prop.shape(tube([legX, 0, edge], [legX, top - 0.05, edge], 0.03), PALETTE.bamboo);
    }
  }
}

/** Glazed water jar under a wooden lid, with a coconut-shell ladle on top. */
function addWaterJar(prop: PropBuilder): void {
  const { x, z, radius, blocks } = JAR;
  prop.solidCylinder(radius, blocks, { x, z });
  const body = turned(
    [
      [0, 0],
      [0.2, 0],
      [0.3, 0.2],
      [0.32, 0.42],
      [0.25, 0.62],
      [0.2, 0.7],
      [0.22, 0.74],
    ],
    10,
  );
  prop.shape(faceted(body), PALETTE.clayJar, { x, z });
  prop.cylinder(PALETTE.woodDark, 0.24, 0.03, { x, y: 0.74, z, sides: 8 });
  prop.cylinder(PALETTE.bark, 0.07, 0.06, { x: x + 0.05, y: 0.77, z, topRadius: 0.03, sides: 6 });
  prop.shape(tube([x + 0.05, 0.8, z], [x - 0.18, 0.84, z + 0.08], 0.012, 4), PALETTE.bambooOld);
}

/** Điếu cày: a bamboo water pipe, leaning in the corner behind the jar. */
function addWaterPipe(prop: PropBuilder): void {
  prop.shape(tube([1.93, 0, 1.34], [1.96, 0.72, 1.37], 0.035, 6), PALETTE.bambooOld);
  prop.shape(tube([1.93, 0.2, 1.34], [1.86, 0.3, 1.3], 0.012, 4), PALETTE.bambooOld);
}
