import { CylinderGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { CLASS_DOOR, CLASS_WINDOW, CLASSROOM } from './classroomLayout';
import { addOpenClassroom } from './classroomShell';
import {
  COUNTRY_HOUSE_VERANDA,
  EAVE_UNDERSIDE,
  frameCountryHouse,
  OVERHANG,
  VERANDA_FLOOR,
  type CountryHouseFrame,
} from './countryHouseFrame';
import { addCountryRoof } from './countryHouseRoof';
import { addLettering } from './lettering';
import { tube } from './shapes';

export { CLASSROOM } from './classroomLayout';
const WALL = '#EFCF7A';
const TRIM = PALETTE.wallWhite;

/**
 * Dãy lớp học: a row of classrooms under one tiled roof, washed yellow, with green doors and
 * barred windows behind a veranda. Its front looks towards -Z; the origin is the middle of the
 * row. What is shut blocks as one box; the veranda is a place to stand. One can go into the room
 * with the number `open`, whose inside is `addClassroom`.
 */
export function addSchoolhouse(
  world: WorldBuilder,
  { rooms, open, ...origin }: Offset & { readonly rooms: number; readonly open?: number },
): void {
  world.place(origin, (prop) => {
    const frame = frameCountryHouse(rooms * CLASSROOM.width, CLASSROOM.depth);
    addShutRooms(prop, frame, 0, open ?? rooms);
    if (open !== undefined) addShutRooms(prop, frame, open + 1, rooms);
    for (let room = 0; room < rooms; room += 1) {
      const middle = (room - (rooms - 1) / 2) * CLASSROOM.width;
      if (room === open) addOpenClassroom(prop, frame, middle, WALL);
      else addClassroomFront(prop, frame, middle);
      const plate = { x: middle + CLASS_DOOR.x, y: 2.32, z: frame.front - 0.02 };
      prop.box(PALETTE.plasticBlue, 0.5, 0.22, 0.03, plate);
    }
    addArcade(prop, frame, rooms);
    addCountryRoof(prop, frame, WALL, PALETTE.white);
  });
}

/** The rooms of a row from one number up to another: they are walls and nothing else. */
function addShutRooms(prop: PropBuilder, frame: CountryHouseFrame, from: number, to: number): void {
  if (to <= from) return;
  const wide = (to - from) * CLASSROOM.width;
  const x = ((from + to) / 2) * CLASSROOM.width - frame.width / 2;
  prop.solidBox(wide, frame.top, CLASSROOM.depth, { x });
  prop.box(WALL, wide, frame.wallHeight, CLASSROOM.depth, { x }, 'plaster');
  prop.box(PALETTE.brick, wide + 0.06, 0.42, CLASSROOM.depth + 0.06, { x }, 'plaster');
}

/** A door at the left of the room and two windows beside it. */
function addClassroomFront(prop: PropBuilder, { front }: CountryHouseFrame, middle: number): void {
  const door = middle + CLASS_DOOR.x;
  const y = VERANDA_FLOOR;
  prop.box(TRIM, CLASS_DOOR.width + 0.2, CLASS_DOOR.height + 0.1, 0.05, {
    x: door,
    y,
    z: front - 0.01,
  });
  for (const side of [-1, 1]) {
    const leaf = { x: door + (side * CLASS_DOOR.width) / 4, y, z: front - 0.04 };
    prop.box(PALETTE.shutter, CLASS_DOOR.width / 2 - 0.03, CLASS_DOOR.height, 0.05, leaf, 'wood');
    const panel = { ...leaf, y: y + 0.25, z: front - 0.07 };
    prop.box(PALETTE.turquoiseDeep, CLASS_DOOR.width / 2 - 0.2, 0.6, 0.02, panel);
    prop.box(PALETTE.turquoiseDeep, CLASS_DOOR.width / 2 - 0.2, 0.7, 0.02, {
      ...panel,
      y: y + 1.05,
    });
  }
  for (const across of CLASS_WINDOW.at) {
    const at = { x: middle + across, y: y + CLASS_WINDOW.sill, z: front - 0.01 };
    prop.box(TRIM, CLASS_WINDOW.width + 0.18, CLASS_WINDOW.height + 0.18, 0.04, {
      ...at,
      y: at.y - 0.09,
    });
    prop.box(PALETTE.glass, CLASS_WINDOW.width, CLASS_WINDOW.height, 0.02, {
      ...at,
      z: front - 0.04,
    });
    for (let bar = 0; bar < 5; bar += 1) {
      const x = at.x + ((bar + 0.5) / 5 - 0.5) * CLASS_WINDOW.width;
      prop.box(PALETTE.shutter, 0.04, CLASS_WINDOW.height, 0.03, { x, y: at.y, z: front - 0.06 });
    }
    prop.box(PALETTE.shutter, CLASS_WINDOW.width, 0.05, 0.035, {
      ...at,
      y: at.y + CLASS_WINDOW.height / 2,
      z: front - 0.06,
    });
  }
}

/** The veranda: its floor, a square pillar between every two rooms, and the roof over it. */
function addArcade(prop: PropBuilder, frame: CountryHouseFrame, rooms: number): void {
  const { width, front, edge } = frame;
  const floor = { z: (front + edge) / 2 };
  prop.solidBox(width, VERANDA_FLOOR, COUNTRY_HOUSE_VERANDA, floor);
  prop.box(PALETTE.stone, width, VERANDA_FLOOR, COUNTRY_HOUSE_VERANDA, floor, 'plaster');
  const z = edge + 0.18;
  const eave = frame.under(z);
  for (let index = 0; index <= rooms; index += 1) {
    const inset = index === 0 ? 0.2 : index === rooms ? -0.2 : 0;
    const x = (index - rooms / 2) * CLASSROOM.width + inset;
    prop.solidBox(0.28, eave, 0.28, { x, z });
    prop.box(TRIM, 0.28, eave, 0.28, { x, z }, 'plaster');
    prop.box(PALETTE.brick, 0.32, 0.42, 0.32, { x, z }, 'plaster');
  }
  prop.box(TRIM, width, 0.18, 0.16, { y: eave - 0.18, z }, 'plaster');
  const span = COUNTRY_HOUSE_VERANDA + OVERHANG.front;
  const slab = { y: EAVE_UNDERSIDE, z: front - span / 2 };
  prop.solidBox(width + OVERHANG.side * 2, frame.wallHeight + 0.25 - EAVE_UNDERSIDE, span, slab);
}

/** Height of the middle of the drum's skin above the ground. */
export const SCHOOL_DRUM_HEIGHT = 1.35;

/**
 * Trống trường: the big red drum that says when lessons begin and when they are over, in a frame
 * of its own, its skin towards -Z.
 */
export function addSchoolDrum(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(1.3, 2.5, 0.9);
    for (const x of [-0.62, 0.62]) {
      for (const z of [-0.3, 0.3]) {
        prop.shape(tube([x, 0, z * 1.4], [x, 2, z * 0.4], 0.05, 6), PALETTE.woodDark);
      }
      prop.box(PALETTE.woodDark, 0.1, 0.1, 0.9, { x, y: 0.3 }, 'wood');
    }
    prop.box(PALETTE.woodDark, 1.5, 0.12, 0.16, { y: 1.96 }, 'wood');
    prop.box(PALETTE.roofTerracotta, 1.7, 0.08, 1, { y: 2.16 });
    prop.box(PALETTE.roofTerracotta, 1.3, 0.08, 0.6, { y: 2.24 });
    const barrel = (radius: number, end: number, length: number, at: number): CylinderGeometry =>
      new CylinderGeometry(end, radius, length, 18).rotateX(-Math.PI / 2).translate(0, 0, at);
    const y = SCHOOL_DRUM_HEIGHT;
    // Bulging in the middle, so of two halves; then the skins and the rings of their nails.
    prop.shape(barrel(0.5, 0.42, 0.36, -0.18), PALETTE.plasticRed, { y });
    prop.shape(barrel(0.42, 0.5, 0.36, 0.18), PALETTE.plasticRed, { y });
    for (const side of [-1, 1]) {
      prop.shape(barrel(0.43, 0.43, 0.05, side * 0.34), PALETTE.gold, { y });
      prop.shape(barrel(0.38, 0.38, 0.04, side * 0.36), PALETTE.sunlitCream, { y });
    }
    for (const x of [-0.5, 0.5]) {
      prop.shape(tube([x * 0.8, y + 0.3, 0], [x, 1.98, 0], 0.02, 4), PALETTE.straw);
    }
    // The stick leans against the frame.
    prop.shape(tube([0.7, 0.05, -0.5], [0.66, 0.8, -0.36], 0.03, 5, 0.045), PALETTE.wood);
  });
}

const GATE = { pillar: 0.6, height: 2.9, board: 0.85 } as const;

/**
 * A yard's gate, read from -Z: two square pillars with flat caps, and a painted board across them
 * that says what lies behind. The way under it is `width` wide.
 */
export function addNameGate(
  world: WorldBuilder,
  {
    width,
    text,
    board,
    ...origin
  }: Offset & { readonly width: number; readonly text: string; readonly board: string },
): void {
  world.place(origin, (prop) => {
    const { pillar, height } = GATE;
    const half = width / 2 + pillar / 2;
    for (const side of [-1, 1]) {
      const x = side * half;
      prop.solidBox(pillar, height + GATE.board, pillar, { x });
      prop.box(PALETTE.brick, pillar + 0.08, 0.45, pillar + 0.08, { x }, 'plaster');
      prop.box(WALL, pillar, height - 0.45, pillar, { x, y: 0.45 }, 'plaster');
      prop.box(TRIM, 0.3, 1.5, 0.03, { x, y: 0.85, z: -pillar / 2 }, 'plaster');
    }
    const span = half * 2 + pillar + 0.3;
    prop.solidBox(span, GATE.board + 0.2, 0.4, { y: height - 0.1 });
    prop.box(TRIM, span, 0.14, pillar + 0.2, { y: height - 0.1 }, 'plaster');
    prop.box(board, span - 0.2, GATE.board, 0.22, { y: height });
    prop.box(TRIM, span, 0.1, 0.5, { y: height + GATE.board }, 'plaster');
    addLettering(prop, text, {
      x: 0,
      y: height + 0.26,
      z: -0.11,
      height: 0.36,
      color: PALETTE.sunlitCream,
      depth: 0.04,
    });
  });
}

/** Ô nhảy lò cò: the squares of hopscotch in chalk, laid out towards +Z. */
export function addHopscotch(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const size = 0.62;
    const line = 0.05;
    const square = (x: number, row: number): void => {
      const z = row * size;
      for (const end of [-1, 1]) {
        prop.box(PALETTE.wallWhite, size + line, 0.012, line, { x, z: z + (end * size) / 2 });
        prop.box(PALETTE.wallWhite, line, 0.012, size, { x: x + (end * size) / 2, z });
      }
    };
    [0, 1, 2, 4, 6].forEach((row) => {
      square(0, row);
    });
    for (const row of [3, 5]) for (const x of [-size / 2, size / 2]) square(x, row);
  });
}
