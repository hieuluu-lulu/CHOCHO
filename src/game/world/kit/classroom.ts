import { BoxGeometry, PlaneGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import {
  BLACKBOARD,
  CLASS_DOOR,
  CLASS_WINDOW,
  CLASSROOM,
  DESKS,
  TEACHERS_TABLE,
} from './classroomLayout';
import { addBackWall, addShelf } from './classroomThings';
import { EAVE_UNDERSIDE, frameCountryHouse, VERANDA_FLOOR, WALL } from './countryHouseFrame';
import { addLettering } from './lettering';
import { DADO, LIMEWASH } from './roomPaint';
import { tube } from './shapes';

/** Cement tiles in two shades of grey-green, as in every school. */
const TILE = { size: 0.5, colors: ['#C9CDBB', '#B7BEAC'], grout: '#8E9486', joint: 0.015 } as const;
/** What is seen from inside lies this far before the walls. */
const SKIN = 0.012;
const CHALK = '#EEF3EA';
const DESK_WOOD = '#C08A4E';
const BENCH_WOOD = '#A87440';

const wide = CLASSROOM.width;
const deep = CLASSROOM.depth - WALL * 2;
const tall = frameCountryHouse(wide, CLASSROOM.depth).wallHeight;

/**
 * The inside of the classroom that one can go into: floor and ceiling, painted walls, blackboard,
 * benches and desks. It goes where `addOpenClassroom` has left room for it; the measures are those
 * of `classroomLayout`.
 */
export function addClassroom(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    addFloor(prop);
    addCeiling(prop);
    addPaint(prop);
    for (const [row, x] of DESKS.rows.entries())
      for (const side of [-1, 1]) addDesk(prop, x, side * DESKS.aside, row * 2 + side);
    addTeachersTable(prop);
    addShelf(prop, { x: 0.8, z: CLASSROOM.depth / 2 - WALL });
    addDoorLeaves(prop);
  });
  // From here on -Z looks into the room, away from the wall.
  world.within(origin, () => {
    world.place(
      { x: wide / 2 - SKIN, y: VERANDA_FLOOR, z: BLACKBOARD.z, yaw: Math.PI / 2 },
      addBlackboard,
    );
    world.place({ x: SKIN - wide / 2, y: VERANDA_FLOOR, yaw: -Math.PI / 2 }, addBackWall);
  });
}

const flat = (geometry: BufferGeometry): BufferGeometry => geometry.rotateX(-Math.PI / 2);

function addFloor(prop: PropBuilder): void {
  prop.solidBox(wide, VERANDA_FLOOR, CLASSROOM.depth);
  prop.shape(flat(new PlaneGeometry(wide, deep)), TILE.grout, { y: VERANDA_FLOOR });
  prop.shape(flat(new PlaneGeometry(CLASS_DOOR.width, WALL)), PALETTE.stone, {
    x: CLASS_DOOR.x,
    y: VERANDA_FLOOR + 0.002,
    z: WALL / 2 - CLASSROOM.depth / 2,
  });
  const [columns, rows] = [Math.round(wide / TILE.size), Math.round(deep / TILE.size)];
  const [pitchX, pitchZ] = [wide / columns, deep / rows];
  for (let column = 0; column < columns; column += 1)
    for (let row = 0; row < rows; row += 1)
      prop.shape(
        flat(new PlaneGeometry(pitchX - TILE.joint, pitchZ - TILE.joint)),
        TILE.colors[(column + row) % 2] ?? TILE.grout,
        {
          x: (column + 0.5) * pitchX - wide / 2,
          y: VERANDA_FLOOR + 0.004,
          z: (row + 0.5) * pitchZ - deep / 2,
        },
      );
}

/** White boards, two beams, and a long lamp on either side of the aisle. */
function addCeiling(prop: PropBuilder): void {
  const y = tall - SKIN;
  prop.shape(new PlaneGeometry(wide, deep).rotateX(Math.PI / 2), PALETTE.wallWhite, { y });
  for (const x of [-1.2, 1.2]) prop.box(PALETTE.wood, 0.12, 0.12, deep, { x, y: y - 0.12 }, 'wood');
  for (const z of [-1.3, 1.3]) {
    prop.box(PALETTE.steel, 1.3, 0.05, 0.12, { y: 2.72, z });
    prop.box(PALETTE.white, 1.2, 0.05, 0.05, { y: 2.68, z });
    for (const x of [-0.5, 0.5]) prop.box(PALETTE.steel, 0.012, y - 2.76, 0.012, { x, y: 2.76, z });
    prop.glow({ y: 2.66, z });
  }
}

/** Washed cream over a coat of oil paint that is wiped clean, as seen from inside. */
function addPaint(prop: PropBuilder): void {
  const paint = (
    width: number,
    low: number,
    high: number,
    at: { readonly x: number; readonly z: number; readonly yaw: number },
  ): void => {
    for (const [from, to, color] of [
      [low, Math.min(high, DADO.height + VERANDA_FLOOR), DADO.color],
      [Math.max(low, DADO.height + VERANDA_FLOOR), high, LIMEWASH],
    ] as const)
      if (to > from)
        prop.shape(new PlaneGeometry(width, to - from), color, { ...at, y: (from + to) / 2 });
  };
  const [x, z] = [wide / 2 - SKIN, deep / 2 - SKIN];
  paint(deep, 0, tall, { x, z: 0, yaw: -Math.PI / 2 });
  paint(deep, 0, tall, { x: -x, z: 0, yaw: Math.PI / 2 });
  paint(wide, 0, tall, { x: 0, z, yaw: Math.PI });
  // The front wall, round what is open in it.
  const openings = [
    ...CLASS_WINDOW.at.map((at) => ({
      ...{ at, width: CLASS_WINDOW.width, low: VERANDA_FLOOR + CLASS_WINDOW.sill },
      high: VERANDA_FLOOR + CLASS_WINDOW.sill + CLASS_WINDOW.height,
    })),
    { at: CLASS_DOOR.x, width: CLASS_DOOR.width, low: 0, high: VERANDA_FLOOR + CLASS_DOOR.height },
  ].sort((one, other) => one.at - other.at);
  let from = -wide / 2;
  const between = (to: number): void => {
    paint(to - from, 0, tall, { x: (from + to) / 2, z: -z, yaw: 0 });
  };
  for (const { at, width, low, high } of openings) {
    between(at - width / 2);
    paint(width, high, tall, { x: at, z: -z, yaw: 0 });
    if (low > 0) paint(width, 0, low, { x: at, z: -z, yaw: 0 });
    from = at + width / 2;
  }
  between(wide / 2);
}

/** Both leaves stand straight into the room, out of everybody's way. */
function addDoorLeaves(prop: PropBuilder): void {
  const leaf = CLASS_DOOR.width / 2 - 0.02;
  for (const side of [-1, 1]) {
    const x = CLASS_DOOR.x + side * (CLASS_DOOR.width / 2 + 0.05);
    const z = WALL - CLASSROOM.depth / 2 + leaf / 2;
    const y = VERANDA_FLOOR + 0.02;
    prop.box(PALETTE.shutter, 0.05, CLASS_DOOR.height - 0.05, leaf, { x, y, z }, 'wood');
    for (const face of [-1, 1])
      for (const [low, high] of [
        [0.22, 0.85],
        [1.02, 1.8],
      ] as const)
        prop.box(PALETTE.turquoiseDeep, 0.012, high - low, leaf - 0.16, {
          x: x + face * 0.028,
          y: y + low,
          z,
        });
  }
}

/** Schoolbooks: how they are covered. */
const COVERS = ['#C8402F', '#3F7FB5', '#E0B050', '#668B4B', '#8E5BA6', '#E58B36'];

/** A long desk with its bench: a shelf under the top, and what three children need on it. */
function addDesk(prop: PropBuilder, bench: number, z: number, seed: number): void {
  const { ahead, depth, length, height, seat } = DESKS;
  const [x, floor] = [bench + ahead, VERANDA_FLOOR];
  const top = floor + height;
  prop.box(DESK_WOOD, depth, 0.035, length, { x, y: top - 0.035, z }, 'wood');
  prop.box(BENCH_WOOD, depth - 0.08, 0.02, length - 0.12, { x, y: top - 0.18, z }, 'wood');
  // The board before the knees.
  prop.box(DESK_WOOD, 0.025, 0.26, length - 0.1, { x: x + 0.15, y: top - 0.3, z }, 'wood');
  prop.box(
    BENCH_WOOD,
    DESKS.bench,
    0.035,
    length,
    { x: bench, y: floor + seat - 0.035, z },
    'wood',
  );
  for (const end of [-1, 1]) {
    const along = z + end * (length / 2 - 0.12);
    for (const at of [x - 0.15, x + 0.15])
      prop.box(BENCH_WOOD, 0.05, height - 0.03, 0.05, { x: at, y: floor, z: along }, 'wood');
    prop.box(BENCH_WOOD, 0.16, seat - 0.03, 0.05, { x: bench, y: floor, z: along }, 'wood');
    // One rail holds bench and desk together.
    prop.box(BENCH_WOOD, ahead, 0.04, 0.04, { x: bench + ahead / 2, y: floor + 0.05, z: along });
  }
  // One walks round them, but looks over them.
  prop.barrierBox(ahead + depth / 2 + DESKS.bench / 2, 0.75, length, {
    x: bench + (ahead + depth / 2 - DESKS.bench / 2) / 2,
    y: floor,
    z,
  });
  for (const place of [-1, 0, 1]) {
    const at = z + place * DESKS.pitch;
    const turn = ((seed * 7 + place * 5) % 5) * 0.05;
    // The notebook lies open before the child, with a line or two in it.
    prop.box(PALETTE.wallWhite, 0.2, 0.012, 0.29, { x: x - 0.04, y: top, z: at, yaw: turn });
    prop.box(PALETTE.plasticBlue, 0.206, 0.006, 0.296, { x: x - 0.04, y: top, z: at, yaw: turn });
    for (const line of [-0.05, 0, 0.05])
      prop.box('#6E86B8', 0.006, 0.003, 0.09, {
        ...{ x: x - 0.04 + line, y: top + 0.012, z: at + 0.07, yaw: turn },
      });
    const cover = COVERS[(seed * 3 + place + 8) % COVERS.length] ?? PALETTE.gold;
    prop.box(cover, 0.13, 0.03, 0.18, { x: x + 0.12, y: top, z: at - 0.2, yaw: turn * 2 });
  }
}

/** With a cloth on it, a vase, a pile of notebooks to be marked, and a chair behind. */
function addTeachersTable(prop: PropBuilder): void {
  const { x, z, width, depth, height } = TEACHERS_TABLE;
  const y = VERANDA_FLOOR;
  prop.barrierBox(depth, 1, width, { x, y, z });
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    prop.box(
      BENCH_WOOD,
      0.06,
      height - 0.03,
      0.06,
      { x: x + dx * (depth / 2 - 0.06), y, z: z + dz * (width / 2 - 0.06) },
      'wood',
    );
  prop.box(DESK_WOOD, depth, 0.04, width, { x, y: y + height - 0.04, z }, 'wood');
  // The cloth hangs down towards the class.
  prop.box('#5FA3B8', depth + 0.03, 0.012, width * 0.72, { x: x - 0.01, y: y + height, z });
  prop.box('#5FA3B8', 0.012, 0.32, width * 0.72, {
    x: x - depth / 2 - 0.02,
    y: y + height - 0.31,
    z,
  });
  prop.box(PALETTE.wallWhite, 0.014, 0.03, width * 0.72, {
    ...{ x: x - depth / 2 - 0.021, y: y + height - 0.29, z },
  });
  const top = y + height + 0.012;
  for (let book = 0; book < 5; book += 1)
    prop.box(COVERS[book] ?? PALETTE.gold, 0.18, 0.018, 0.25, {
      ...{ x: x + 0.05, y: top + book * 0.018, z: z - 0.22, yaw: ((book * 13) % 5) * 0.06 },
    });
  prop.cylinder(PALETTE.plasticBlue, 0.05, 0.18, {
    x,
    y: top,
    z: z + 0.25,
    topRadius: 0.065,
    sides: 9,
  });
  for (let stalk = 0; stalk < 5; stalk += 1) {
    const [dx, dz] = [Math.sin(stalk * 1.3) * 0.11, Math.cos(stalk * 1.3) * 0.11];
    const [fromY, toY] = [top + 0.15, top + 0.34 + (stalk % 2) * 0.05];
    prop.shape(
      tube([x, fromY, z + 0.25], [x + dx, toY, z + 0.25 + dz], 0.008, 4),
      PALETTE.leafGreen,
    );
    prop.shape(new BoxGeometry(0.07, 0.05, 0.07).rotateY(stalk), '#E8637A', {
      ...{ x: x + dx, y: toY, z: z + 0.25 + dz },
    });
  }
  const chair = x + 0.5;
  prop.box(DESK_WOOD, 0.36, 0.035, 0.38, { x: chair, y: y + 0.42, z }, 'wood');
  prop.box(DESK_WOOD, 0.03, 0.24, 0.36, { x: chair + 0.17, y: y + 0.64, z }, 'wood');
  for (const dx of [-0.15, 0.16])
    for (const dz of [-0.16, 0.16])
      prop.box(BENCH_WOOD, 0.035, dx > 0 ? 0.86 : 0.42, 0.035, { x: chair + dx, y, z: z + dz });
}

/** In a wooden frame, with what is learnt today in chalk, and over it what comes before learning. */
function addBlackboard(prop: PropBuilder): void {
  const { width, height, foot } = BLACKBOARD;
  prop.box(
    PALETTE.woodDark,
    width + 0.14,
    height + 0.14,
    0.03,
    { y: foot - 0.07, z: -0.015 },
    'wood',
  );
  prop.box('#2C5A48', width, height, 0.02, { y: foot, z: -0.035 });
  prop.box(PALETTE.wood, width, 0.03, 0.1, { y: foot - 0.09, z: -0.06 }, 'wood');
  [CHALK, '#F0C2C2', '#F2E2A0'].forEach((color, index) => {
    prop.box(color, 0.07, 0.015, 0.015, { x: 0.5 - index * 0.13, y: foot - 0.06, z: -0.08 });
  });
  prop.box('#5B4A7A', 0.14, 0.05, 0.06, { x: -0.9, y: foot - 0.06, z: -0.07 });
  const chalk = { z: -0.045, color: CHALK, depth: 0.004 };
  addLettering(prop, 'LỚP HỌC HÈ', { ...chalk, x: 0, y: foot + 0.84, height: 0.13 });
  prop.box(CHALK, 0.9, 0.01, 0.004, { y: foot + 0.78, z: -0.047 });
  addLettering(prop, 'A Ă Â B C D Đ E Ê', { ...chalk, x: 0.35, y: foot + 0.53, height: 0.12 });
  addLettering(prop, 'CON CÒ BAY LẢ BAY LA', {
    ...{ ...chalk, x: 0.2, y: foot + 0.28, height: 0.095, color: '#F2E2A0' },
  });
  addLettering(prop, 'BAY TỪ CỬA PHỦ', { ...chalk, x: 0.4, y: foot + 0.08, height: 0.095 });
  const motto = { x: 0, z: -0.02, height: 0.15, color: PALETTE.plasticRed, depth: 0.02 };
  const over = EAVE_UNDERSIDE - VERANDA_FLOOR + 0.2;
  addLettering(prop, 'TIÊN HỌC LỄ', { ...motto, x: 1.05, y: over });
  addLettering(prop, 'HẬU HỌC VĂN', { ...motto, x: -1.05, y: over });
}
