import { Path, PlaneGeometry, Shape, ShapeGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyBoxUv } from '../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addVerandaFloor } from './countryHouse';
import {
  DOOR,
  frameCountryHouse,
  VERANDA_FLOOR,
  WALL,
  WINDOW,
  type CountryHouseFrame,
} from './countryHouseFrame';

/** Limewash inside, and the oil paint below it that is wiped clean. */
const LIMEWASH = '#F4E7C6';
const DADO = { color: '#8DBDB0', height: 1 } as const;
/** Gạch tàu: square floor tiles of baked clay, in two shades. */
const TILE = { size: 0.56, colors: ['#BE6A4C', '#B15C41'], grout: '#8E4A37', joint: 0.02 } as const;
/** What is seen from inside lies this far before the walls of the house. */
const SKIN = 0.012;

/** The walls as they are seen from inside: where the middle of one is, and which way it looks. */
interface Side {
  readonly width: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface CountryRoomOptions extends Offset {
  readonly width: number;
  readonly depth: number;
}

/**
 * The inside of a country house that is `open`: one room under the whole roof, with a tiled floor
 * and painted walls. The walls are only seen from inside, so that whoever looks from outside, once
 * the roof is off, sees past the nearest ones into the room. It goes where its house goes.
 */
export function addCountryRoom(
  world: WorldBuilder,
  { width, depth, ...origin }: CountryRoomOptions,
): void {
  world.place(origin, (prop) => {
    const frame = frameCountryHouse(width, depth);
    addVerandaFloor(prop, frame, true);
    addFloor(prop, frame);
    addInnerWalls(prop, frame);
    addOpenLeaves(prop, frame);
    for (const side of [-1, 1]) addWindowFrame(prop, (side * width) / 3, frame.front);
  });
}

function addFloor(prop: PropBuilder, { width, depth, front }: CountryHouseFrame): void {
  prop.solidBox(width, VERANDA_FLOOR, depth);
  const [wide, deep] = [width - WALL * 2, depth - WALL * 2];
  const flat = (geometry: BufferGeometry): BufferGeometry => geometry.rotateX(-Math.PI / 2);
  // Under the door as well, up to the veranda.
  prop.shape(flat(new PlaneGeometry(wide, deep)), TILE.grout, { y: VERANDA_FLOOR });
  const sill = { y: VERANDA_FLOOR + 0.001, z: front + WALL / 2 };
  prop.shape(flat(new PlaneGeometry(DOOR.width, WALL)), PALETTE.stone, sill);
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

function addInnerWalls(
  prop: PropBuilder,
  { width, depth, front, wallHeight }: CountryHouseFrame,
): void {
  const [wide, deep] = [width - WALL * 2, depth - WALL * 2];
  const inside = depth / 2 - WALL - SKIN;
  const far = width / 2 - WALL - SKIN;
  const whole: readonly Side[] = [
    { width: wide, x: 0, z: inside, yaw: Math.PI },
    { width: deep, x: -far, z: 0, yaw: Math.PI / 2 },
    { width: deep, x: far, z: 0, yaw: -Math.PI / 2 },
  ];
  const upper = wallHeight - DADO.height;
  for (const side of whole) {
    paint(prop, panel(side.width, DADO.height), DADO.color, side, 0);
    paint(prop, panel(side.width, upper), LIMEWASH, side, DADO.height);
  }
  // The front one, on either side of the door and over it.
  const beside = (wide - DOOR.width) / 2;
  const z = front + WALL + SKIN;
  for (const side of [-1, 1]) {
    const at: Side = { width: beside, x: side * (DOOR.width / 2 + beside / 2), z, yaw: 0 };
    paint(prop, panel(beside, DADO.height), DADO.color, at, 0);
    const window = {
      x: (side * width) / 3 - at.x,
      y: VERANDA_FLOOR + WINDOW.lift - DADO.height,
    };
    paint(prop, panel(beside, upper, window), LIMEWASH, at, DADO.height);
  }
  const lintel = VERANDA_FLOOR + DOOR.height;
  const over: Side = { width: DOOR.width, x: 0, z, yaw: 0 };
  paint(prop, panel(DOOR.width, wallHeight - lintel), LIMEWASH, over, lintel);
}

function paint(
  prop: PropBuilder,
  wall: BufferGeometry,
  color: string,
  side: Side,
  y: number,
): void {
  prop.shape(wall, color, { x: side.x, y, z: side.z, yaw: side.yaw }, 'plaster');
}

/** A piece of wall that looks towards +Z, its foot at y = 0, with a window in it if there is one. */
function panel(
  width: number,
  height: number,
  window?: { readonly x: number; readonly y: number },
): BufferGeometry {
  const half = width / 2;
  const outline = new Shape().moveTo(-half, 0).lineTo(half, 0).lineTo(half, height);
  outline.lineTo(-half, height).closePath();
  if (window) {
    const [reach, y] = [WINDOW.size / 2, window.y];
    const hole = new Path().moveTo(window.x - reach, y).lineTo(window.x - reach, y + WINDOW.size);
    hole
      .lineTo(window.x + reach, y + WINDOW.size)
      .lineTo(window.x + reach, y)
      .closePath();
    outline.holes.push(hole);
  }
  const wall = new ShapeGeometry(outline);
  applyBoxUv(wall, 'plaster');
  return wall;
}

/** The two leaves of the door, folded back against the wall, their panels to the room. */
function addOpenLeaves(prop: PropBuilder, { front }: CountryHouseFrame): void {
  const wide = DOOR.width / 2 - 0.02;
  const z = front + WALL + 0.06;
  for (const side of [-1, 1]) {
    const x = side * (DOOR.width / 2 + 0.06 + wide / 2);
    const y = VERANDA_FLOOR + 0.04;
    prop.box(PALETTE.bark, wide, DOOR.height - 0.08, 0.05, { x, y, z }, 'wood');
    prop.box(PALETTE.wood, 0.5, 1, 0.02, { x, y: y + 0.84, z: z + 0.03 }, 'wood');
    prop.box(PALETTE.wood, 0.5, 0.5, 0.02, { x, y: y + 0.16, z: z + 0.03 }, 'wood');
  }
}

/** Bars and a frame in the opening of a window: one looks out between them. */
function addWindowFrame(prop: PropBuilder, x: number, front: number): void {
  const { size, bars, lift } = WINDOW;
  const y = VERANDA_FLOOR + lift;
  const z = front + WALL;
  for (const side of [-1, 1])
    prop.box(PALETTE.woodDark, 0.08, size + 0.16, 0.06, {
      x: x + side * (size / 2 + 0.04),
      y: y - 0.08,
      z,
    });
  for (const edge of [-0.08, size])
    prop.box(PALETTE.woodDark, size, 0.08, 0.06, { x, y: y + edge, z });
  for (let bar = 1; bar <= bars; bar += 1)
    prop.box(PALETTE.wood, 0.05, size, 0.04, { x: x - size / 2 + (bar / (bars + 1)) * size, y, z });
}
