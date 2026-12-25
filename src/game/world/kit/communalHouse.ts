import { BoxGeometry, CylinderGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyRidgeUv } from '../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { createPitchedRoof } from './countryParts';
import { tube, type Point } from './shapes';

export const COMMUNAL_HOUSE_WIDTH = 13;
export const COMMUNAL_HOUSE_DEPTH = 6.4;
/** The porch lies this far in front of the front wall, on the same platform. */
export const COMMUNAL_HOUSE_PORCH = 1.7;

const HALF_X = COMMUNAL_HOUSE_WIDTH / 2;
const HALF_Z = COMMUNAL_HOUSE_DEPTH / 2;
/** Two steps of this height lead up to the platform. */
const STEP = 0.14;
const PLATFORM = STEP * 2;
const WALL_HEIGHT = 3.1;
/** The roof reaches this far past the walls at the sides and the back, and covers the porch. */
const EAVES = { side: 1.2, back: 1, front: COMMUNAL_HOUSE_PORCH + 0.5 };
const RISE = 3;
const COLUMNS = 6;
const COLUMN_RADIUS = 0.15;
const LACQUER = '#7E2A1E';
const GILT = '#E2B23C';

/**
 * Đình làng: the communal house of a village, its front towards -Z. A hall of five bays behind
 * a porch of lacquered columns, on a low brick platform with steps along the front, under a broad
 * hipped roof whose corners sweep up. It blocks as one box up to its ridge; the platform can be
 * walked onto, and the roof over the porch is above head height.
 */
export function addCommunalHouse(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    addPlatform(prop);
    addHall(prop);
    addPorch(prop);
    addRoof(prop);
  });
}

/** The brick platform under hall and porch, and the two steps along the front of it. */
function addPlatform(prop: PropBuilder): void {
  const front = -HALF_Z - COMMUNAL_HOUSE_PORCH;
  const depth = COMMUNAL_HOUSE_DEPTH + COMMUNAL_HOUSE_PORCH;
  const at = { z: (front + HALF_Z) / 2 };
  prop.solidBox(COMMUNAL_HOUSE_WIDTH + 0.4, PLATFORM, depth, at);
  prop.box(PALETTE.white, COMMUNAL_HOUSE_WIDTH + 0.4, PLATFORM - 0.05, depth, at, 'brick');
  const coping = { ...at, y: PLATFORM - 0.05 };
  prop.box(PALETTE.stone, COMMUNAL_HOUSE_WIDTH + 0.46, 0.05, depth + 0.06, coping, 'plaster');
  const step = { z: front - 0.2 };
  prop.solidBox(COMMUNAL_HOUSE_WIDTH - 1, STEP, 0.4, step);
  prop.box(PALETTE.stone, COMMUNAL_HOUSE_WIDTH - 1, STEP, 0.4, step, 'plaster');
}

/** Limewashed gable and back walls, and a front of lacquered doors under the name board. */
function addHall(prop: PropBuilder): void {
  prop.solidBox(COMMUNAL_HOUSE_WIDTH, WALL_HEIGHT + RISE + 0.5, COMMUNAL_HOUSE_DEPTH);
  const body = { y: PLATFORM };
  prop.box(
    PALETTE.limewash,
    COMMUNAL_HOUSE_WIDTH,
    WALL_HEIGHT - PLATFORM,
    COMMUNAL_HOUSE_DEPTH,
    body,
    'plaster',
  );
  const front = -HALF_Z - 0.02;
  const bay = (COMMUNAL_HOUSE_WIDTH - 0.6) / 5;
  for (let index = 0; index < 5; index += 1) {
    const x = -HALF_X + 0.3 + (index + 0.5) * bay;
    // Each bay: two leaves of dark wood with a lattice in their upper half.
    prop.box(PALETTE.woodDark, bay - 0.16, 2.3, 0.06, { x, y: PLATFORM + 0.05, z: front }, 'wood');
    for (const leaf of [-1, 1]) {
      const lattice = { x: x + (leaf * (bay - 0.16)) / 4, y: PLATFORM + 1.35, z: front - 0.035 };
      prop.box(LACQUER, bay / 2 - 0.2, 0.8, 0.02, lattice);
      for (const bar of [-1, 0, 1]) {
        const rail = { ...lattice, x: lattice.x + bar * (bay / 8 - 0.04), z: front - 0.05 };
        prop.box(GILT, 0.025, 0.8, 0.012, rail);
      }
    }
    prop.box(LACQUER, 0.12, 2.5, 0.1, { x: x - bay / 2, y: PLATFORM, z: front });
  }
  prop.box(LACQUER, 0.12, 2.5, 0.1, { x: HALF_X - 0.3, y: PLATFORM, z: front });
  prop.box(LACQUER, COMMUNAL_HOUSE_WIDTH - 0.5, 0.16, 0.12, { y: PLATFORM + 2.4, z: front });
  // The name board over the middle door: gilt characters on red lacquer.
  prop.box(GILT, 2.3, 0.72, 0.06, { y: PLATFORM + 2.02, z: front - 0.05 });
  prop.box(LACQUER, 2.14, 0.56, 0.04, { y: PLATFORM + 2.1, z: front - 0.075 });
  for (const sign of [-1, 0, 1]) {
    prop.box(GILT, 0.34, 0.34, 0.02, { x: sign * 0.62, y: PLATFORM + 2.21, z: front - 0.1 });
    prop.box(LACQUER, 0.12, 0.12, 0.02, { x: sign * 0.62, y: PLATFORM + 2.32, z: front - 0.112 });
  }
}

/** A row of lacquered columns on stone feet along the edge of the porch, under a carved beam. */
function addPorch(prop: PropBuilder): void {
  const z = -HALF_Z - COMMUNAL_HOUSE_PORCH + 0.3;
  const top = WALL_HEIGHT - 0.25;
  for (let column = 0; column < COLUMNS; column += 1) {
    const x = -HALF_X + 0.5 + (column / (COLUMNS - 1)) * (COMMUNAL_HOUSE_WIDTH - 1);
    prop.solidBox(COLUMN_RADIUS * 2, top, COLUMN_RADIUS * 2, { x, z });
    prop.cylinder(PALETTE.stone, COLUMN_RADIUS + 0.1, 0.16, { x, y: PLATFORM, z, sides: 8 });
    const shaft = { x, y: PLATFORM + 0.16, z, topRadius: COLUMN_RADIUS * 0.86, sides: 10 };
    prop.cylinder(LACQUER, COLUMN_RADIUS, top - PLATFORM - 0.16, shaft);
    if (column % 2 === 1) prop.glow({ x: x + 0.6, y: top - 0.35, z: z + 0.3 });
    // A red couplet board on every other column.
    if (column % 5 !== 0) continue;
    prop.box(PALETTE.paperRed, 0.2, 1.3, 0.02, {
      x,
      y: PLATFORM + 0.8,
      z: z - COLUMN_RADIUS - 0.01,
    });
  }
  prop.box(LACQUER, COMMUNAL_HOUSE_WIDTH - 0.6, 0.26, 0.2, { y: top - 0.02, z }, 'wood');
  prop.box(GILT, COMMUNAL_HOUSE_WIDTH - 0.8, 0.05, 0.22, { y: top + 0.06, z });
  prop.pool(4.4, { z: z - 1.6 });
}

/** The hipped roof, the horns at its four corners and the ridge with its sun disc. */
function addRoof(prop: PropBuilder): void {
  const minX = -HALF_X - EAVES.side;
  const maxX = HALF_X + EAVES.side;
  // The roof's own middle lies in front of the hall's, because it also covers the porch.
  const halfZ = (COMMUNAL_HOUSE_DEPTH + EAVES.front + EAVES.back) / 2;
  const middle = (EAVES.back - EAVES.front) / 2;
  const ridge = HALF_X - 2.6;
  const roof = createPitchedRoof({ minX, maxX, halfZ, rise: RISE, ridge: [-ridge, ridge] });
  applyRidgeUv(roof, 'x');
  prop.shape(roof, PALETTE.roofDark, { y: WALL_HEIGHT, z: middle }, 'roof');
  // What of the roof hangs lower than a jump reaches, over the porch and round the walls.
  const slab = { y: WALL_HEIGHT, z: middle };
  prop.solidBox(maxX - minX, RISE * 0.45, halfZ * 2, slab);

  // Đầu đao: the corners of the eaves sweep up and out.
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const corner: Point = [
        side * (maxX - 0.25),
        WALL_HEIGHT + 0.12,
        middle + end * (halfZ - 0.25),
      ];
      const elbow: Point = [corner[0] + side * 0.55, corner[1] + 0.2, corner[2] + end * 0.55];
      const tip: Point = [elbow[0] + side * 0.35, elbow[1] + 0.62, elbow[2] + end * 0.35];
      prop.shape(tube(corner, elbow, 0.13, 6, 0.1), PALETTE.wallWhite);
      prop.shape(tube(elbow, tip, 0.1, 6, 0.025), PALETTE.wallWhite);
      // The hip that runs down to the corner.
      const top: Point = [side * ridge, WALL_HEIGHT + RISE + 0.04, middle];
      prop.shape(tube(top, corner, 0.09, 5), PALETTE.wallWhite);
    }
  }
  const top = WALL_HEIGHT + RISE;
  prop.box(PALETTE.wallWhite, ridge * 2 + 0.5, 0.3, 0.3, { y: top - 0.06, z: middle });
  for (const end of [-1, 1]) {
    const curl = new BoxGeometry(0.7, 0.2, 0.28)
      .rotateZ(end * 0.6)
      .translate(end * (ridge + 0.42), top + 0.36, middle);
    prop.shape(curl, PALETTE.wallWhite);
  }
  // The sun between two flames, in the middle of the ridge.
  const sun = new CylinderGeometry(0.36, 0.36, 0.12, 12).rotateX(Math.PI / 2);
  prop.shape(sun, PALETTE.paperRed, { y: top + 0.56, z: middle });
  const core = new CylinderGeometry(0.2, 0.2, 0.16, 10).rotateX(Math.PI / 2);
  prop.shape(core, GILT, { y: top + 0.56, z: middle });
  for (const side of [-1, 1]) {
    const flame = tube(
      [side * 0.45, top + 0.24, middle],
      [side * 0.95, top + 0.78, middle],
      0.1,
      5,
      0.02,
    );
    prop.shape(flame, GILT);
  }
}
