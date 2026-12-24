import { CylinderGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addLettering } from './lettering';
import { tube, turned, type Point } from './shapes';
import { lump } from './streetLife';
import { addSweptRoof } from './sweptRoof';

/** Sizes that whoever puts something into the hall has to know. Its front is towards -Z. */
export const MAIN_HALL = {
  width: 17,
  depth: 11,
  /** The porch lies in front of that, under the same roof. */
  porch: 2.2,
  floor: 0.45,
  /** Over the floor, up to the beams. */
  room: 3.95,
  /** The table for what is brought, and the altar behind it. */
  table: { z: 1.95, width: 5.4, depth: 0.95, height: 0.86 },
  altar: { z: 3.85, width: 7, depth: 2.5, height: 1.3 },
} as const;

const { width: WIDTH, depth: DEPTH, porch: PORCH, floor: FLOOR, room: ROOM } = MAIN_HALL;
const [HALF_X, HALF_Z] = [WIDTH / 2, DEPTH / 2];
const TOP = FLOOR + ROOM;
const STEPS = 3;
const TREAD = 0.36;
const WALL = 0.26;
/** The three bays in the middle are open: this far to either side. */
const OPEN = 5.1;
const BAY = OPEN / 1.5;
const COLUMN = 0.17;
const LACQUER = '#8E2A1E';
const GILT = '#E2B23C';
const WHITEWASH = '#F3E2B4';
const LIME = '#FFF9E8';
/** On the columns: kindness on the one side, living for others on the other. */
const VERSES = {
  mercy: ['TỪ', 'BI', 'HỶ', 'XẢ'],
  giving: ['VÔ', 'NGÃ', 'VỊ', 'THA'],
} as const;

/**
 * Chánh điện: the great hall of a pagoda, open in front so that one walks in from the court, up
 * three steps, between lacquered columns, under two roofs one over the other. The inside is one
 * room, high enough for whoever follows with a camera; what stands in it is up to the altar.
 */
export function addMainHall(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    addFloor(prop);
    addWalls(prop);
    addColumns(prop);
    addBoards(prop);
    addRoofs(prop);
  });
}

function addFloor(prop: PropBuilder): void {
  const depth = DEPTH + PORCH + 0.3;
  const at = { z: HALF_Z + 0.15 - depth / 2 };
  const front = at.z - depth / 2;
  prop.solidBox(WIDTH + 0.6, FLOOR, depth, at);
  prop.box(PALETTE.stone, WIDTH + 0.6, FLOOR - 0.02, depth, at, 'plaster');
  prop.box('#F6C9A0', WIDTH - 0.1, 0.02, depth - 0.3, { ...at, y: FLOOR - 0.02 }, 'brick');
  for (let step = 1; step < STEPS; step += 1) {
    const height = FLOOR - (step * FLOOR) / STEPS;
    const tread = { z: front - (step - 0.5) * TREAD };
    prop.solidBox(OPEN * 2, height, TREAD, tread);
    prop.box(PALETTE.stone, OPEN * 2, height, TREAD, tread, 'plaster');
  }
  // Clouds of stone on either side of the steps.
  for (const side of [-1, 1]) {
    const x = side * (OPEN + 0.2);
    prop.solidBox(0.4, FLOOR + 0.2, TREAD * 2, { x, z: front - TREAD });
    prop.box(PALETTE.stone, 0.4, FLOOR, TREAD * 2, { x, z: front - TREAD }, 'plaster');
    prop.shape(lump(0.24, 0.26, 0.3), PALETTE.stone, { x, y: FLOOR + 0.1, z: front - TREAD * 1.4 });
    prop.shape(lump(0.2, 0.2, 0.24), PALETTE.stone, { x, y: FLOOR + 0.16, z: front - TREAD * 0.6 });
  }
}

/** Closed at the back and the sides, with round windows; the outer bays in front have lattices. */
function addWalls(prop: PropBuilder): void {
  const wall = (width: number, depth: number, at: { x: number; z: number }): void => {
    prop.solidBox(width, TOP, depth, at);
    prop.box(WHITEWASH, width, ROOM, depth, { ...at, y: FLOOR }, 'plaster');
    prop.box(LACQUER, width + 0.04, 0.5, depth + 0.04, { ...at, y: FLOOR }, 'plaster');
  };
  wall(WIDTH, WALL, { x: 0, z: HALF_Z - WALL / 2 });
  // Limewashed inside, so that what light gets in stays there.
  const lining = { y: FLOOR + 0.5, z: HALF_Z - WALL - 0.01 };
  prop.box(LIME, WIDTH - WALL * 2, ROOM - 0.5, 0.02, lining, 'plaster');
  for (const side of [-1, 1]) {
    const x = side * (HALF_X - WALL / 2);
    prop.box(
      LIME,
      0.02,
      ROOM - 0.5,
      DEPTH - WALL,
      { x: side * (HALF_X - WALL - 0.01), y: FLOOR + 0.5, z: -WALL / 2 },
      'plaster',
    );
    wall(WALL, DEPTH - WALL, { x, z: -WALL / 2 });
    for (const z of [-2.7, 1.1]) {
      for (const face of [-1, 1]) {
        const at = { x: x + face * (WALL / 2 + 0.015), y: FLOOR + 2, z };
        const disc = new CylinderGeometry(0.72, 0.72, 0.03, 20).rotateZ(Math.PI / 2);
        prop.shape(disc, '#5E9C94', at);
        prop.shape(new TorusGeometry(0.74, 0.07, 6, 20).rotateY(Math.PI / 2), LACQUER, at);
        // The lattice: the sign for a long life, as far as bars can tell.
        for (const bar of [-0.36, 0, 0.36]) {
          const reach = Math.sqrt(0.7 ** 2 - bar ** 2) * 2;
          const y = at.y - 0.03;
          prop.box(GILT, 0.05, reach, 0.06, { ...at, z: z + bar, y: at.y - reach / 2 });
          prop.box(GILT, 0.05, 0.06, reach, { ...at, y: y + bar });
        }
      }
    }
    const pane = HALF_X - OPEN;
    const at = { x: side * (OPEN + pane / 2), z: -HALF_Z + 0.08 };
    prop.solidBox(pane, TOP, 0.16, at);
    prop.box(PALETTE.woodDark, pane, ROOM, 0.1, { ...at, y: FLOOR }, 'wood');
    for (const z of [at.z - 0.07, at.z + 0.07]) {
      prop.box('#4F2A18', pane - 0.5, 1.7, 0.05, { ...at, z, y: FLOOR + 1.2 });
      for (let bar = 0; bar < 9; bar += 1)
        prop.box(LACQUER, 0.06, 1.7, 0.08, {
          x: at.x + (bar / 8 - 0.5) * (pane - 0.6),
          z,
          y: FLOOR + 1.2,
        });
      for (const y of [1.2, 2.02, 2.85])
        prop.box(LACQUER, pane - 0.4, 0.07, 0.09, { ...at, z, y: FLOOR + y });
      prop.box(LACQUER, pane - 0.5, 0.6, 0.06, { ...at, z, y: FLOOR + 0.35 }, 'wood');
    }
  }
}

function addColumns(prop: PropBuilder): void {
  const column = (x: number, z: number, couplet: keyof typeof VERSES | null = null): void => {
    prop.solidCylinder(COLUMN + 0.03, TOP, { x, z });
    prop.shape(
      turned(
        [
          [COLUMN + 0.14, 0],
          [COLUMN + 0.16, 0.1],
          [COLUMN + 0.04, 0.2],
          [0, 0.2],
        ],
        10,
      ),
      PALETTE.stone,
      { x, y: FLOOR, z },
    );
    prop.cylinder(LACQUER, COLUMN, ROOM - 0.2, { x, y: FLOOR + 0.2, z, sides: 12 });
    for (const y of [0.24, ROOM - 0.62])
      prop.cylinder(GILT, COLUMN + 0.015, 0.07, { x, y: FLOOR + y, z, sides: 12 });
    // Câu đối: a red board with a verse in gold, one word under the other.
    if (couplet === null) return;
    const face = { x, z: z - COLUMN - 0.03 };
    prop.box(GILT, 0.5, 2.06, 0.03, { ...face, y: FLOOR + 1 });
    prop.box(PALETTE.paperRed, 0.44, 2, 0.04, { ...face, y: FLOOR + 1.03 });
    VERSES[couplet].forEach((word, index) => {
      addLettering(prop, word, {
        x,
        y: FLOOR + 2.62 - index * 0.48,
        z: face.z - 0.02,
        height: 0.17,
        color: GILT,
        depth: 0.02,
      });
    });
  };
  const front = -HALF_Z - PORCH + 0.35;
  for (const x of [-HALF_X + 0.3, -OPEN, -BAY / 2, BAY / 2, OPEN, HALF_X - 0.3]) column(x, front);
  for (const x of [-OPEN, -BAY / 2, BAY / 2, OPEN])
    column(x, -HALF_Z + 0.1, x > 0 ? 'mercy' : 'giving');
  // Inside they stand clear of the way to the altar.
  for (const x of [-OPEN, OPEN])
    for (const z of [-1.9, 1.5]) column(x, z, x > 0 ? 'mercy' : 'giving');
  // Beams along and across, on all of them.
  for (const z of [front, -HALF_Z + 0.1, -1.9, 1.5]) {
    prop.box(LACQUER, WIDTH - 0.2, 0.34, 0.24, { y: TOP - 0.42, z }, 'wood');
    prop.box(GILT, WIDTH - 0.3, 0.05, 0.26, { y: TOP - 0.3, z });
  }
  for (const x of [-OPEN, -BAY / 2, BAY / 2, OPEN])
    prop.box(
      PALETTE.woodDark,
      0.2,
      0.24,
      DEPTH + PORCH - 0.6,
      { x, y: TOP - 0.24, z: -PORCH / 2 },
      'wood',
    );
  prop.box(PALETTE.woodDark, WIDTH, 0.06, DEPTH + PORCH, { y: TOP, z: -PORCH / 2 }, 'wood');
}

/** The name of the hall over the way in. */
function addBoards(prop: PropBuilder): void {
  const z = -HALF_Z - PORCH + 0.2;
  const y = TOP - 0.86;
  prop.box(GILT, 7.7, 0.84, 0.06, { y: y - 0.04, z });
  prop.box(LACQUER, 7.54, 0.68, 0.08, { y: y + 0.04, z });
  addLettering(prop, 'ĐẠI HÙNG BẢO ĐIỆN', {
    x: 0,
    y: y + 0.17,
    z: z - 0.04,
    height: 0.36,
    color: GILT,
  });
}

function addRoofs(prop: PropBuilder): void {
  const middle = -PORCH / 2;
  const [halfX, halfZ] = [HALF_X + 1.5, (DEPTH + PORCH) / 2 + 1.1];
  prop.solidBox(halfX * 2 - 1, 5, halfZ * 2 - 1, { y: TOP, z: middle });
  addSweptRoof(prop, {
    y: TOP - 0.1,
    rise: 1.65,
    halfX,
    halfZ,
    topX: HALF_X - 2.2,
    topZ: 3.7,
    lift: 0.7,
    z: middle,
  });
  // Between the two roofs a band of wall with little windows.
  const band = { y: TOP + 1.45, z: middle };
  prop.box(WHITEWASH, (HALF_X - 2.3) * 2, 0.95, 7.2, band, 'plaster');
  for (let pane = -4; pane <= 4; pane += 1)
    for (const side of [-1, 1]) {
      const at = { x: pane * 1.3, y: band.y + 0.26, z: middle + side * 3.61 };
      prop.box(LACQUER, 0.86, 0.46, 0.04, at);
      prop.box(GILT, 0.62, 0.05, 0.06, { ...at, y: at.y + 0.2 });
    }
  const ridge = TOP + 2.3 + 2.35;
  addSweptRoof(prop, {
    y: TOP + 2.3,
    rise: 2.35,
    halfX: HALF_X - 1.1,
    halfZ: 4.9,
    topX: 4.2,
    topZ: 0,
    lift: 0.62,
    z: middle,
  });
  prop.box(PALETTE.wallWhite, 8.9, 0.34, 0.34, { y: ridge - 0.12, z: middle });
  addWheel(prop, { y: ridge + 0.2, z: middle });
  for (const side of [-1, 1]) addDragon(prop, side, { y: ridge + 0.22, z: middle });
}

/** Pháp luân: the wheel with eight spokes, in the middle of the ridge on a little cloud. */
function addWheel(prop: PropBuilder, { y, z }: { y: number; z: number }): void {
  prop.shape(lump(0.5, 0.18, 0.2), PALETTE.wallWhite, { y: y + 0.06, z });
  const hub = y + 0.62;
  prop.shape(new TorusGeometry(0.4, 0.06, 6, 18), GILT, { y: hub, z });
  prop.shape(lump(0.1), GILT, { y: hub, z });
  for (let spoke = 0; spoke < 4; spoke += 1) {
    const angle = (spoke / 4) * Math.PI;
    const [x, up] = [Math.cos(angle) * 0.4, Math.sin(angle) * 0.4];
    prop.shape(tube([-x, hub - up, z], [x, hub + up, z], 0.03, 4), GILT);
  }
}

/** A dragon that winds along the ridge, its head towards the wheel. */
function addDragon(prop: PropBuilder, side: number, { y, z }: { y: number; z: number }): void {
  const green = '#3E8F7C';
  const spine: Point[] = Array.from({ length: 13 }, (_, index) => {
    const t = index / 12;
    return [side * (1.25 + t * 2.95), y + 0.2 + Math.sin(t * 8.4 + 0.9) * (0.26 - t * 0.08), z];
  });
  spine.forEach((point, index) => {
    const next = spine[index + 1];
    if (!next) return;
    const thick = 0.15 - index * 0.009;
    prop.shape(tube(point, next, thick, 6, thick - 0.009), green);
    const [x, up] = [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2];
    prop.shape(lump(0.09, 0.1, 0.03), GILT, { x, y: up + thick + 0.03, z });
  });
  const [head] = spine;
  if (!head) return;
  const [x, up] = [head[0] - side * 0.16, head[1] + 0.1];
  prop.shape(lump(0.2, 0.16, 0.15), green, { x, y: up, z });
  prop.shape(lump(0.13, 0.07, 0.1), GILT, { x: x - side * 0.17, y: up - 0.05, z });
  for (const aside of [-1, 1]) {
    prop.shape(
      tube(
        [x, up + 0.1, z + aside * 0.07],
        [x + side * 0.26, up + 0.36, z + aside * 0.13],
        0.03,
        4,
        0.01,
      ),
      GILT,
    );
    prop.shape(lump(0.035), PALETTE.wallWhite, {
      x: x - side * 0.1,
      y: up + 0.07,
      z: z + aside * 0.12,
    });
  }
}
