import { Path, PlaneGeometry, Shape, ShapeGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyBoxUv } from '../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { frameHouse, HOUSE_MODELS_BY_ID, type HouseModelId } from './house/models';
import { TOWARDS_GABLE } from './house/walls';
import {
  BACK_DOOR,
  DOOR,
  VERANDA_FLOOR,
  WALL,
  WINDOW,
  type CountryHouseFrame,
} from './countryHouseFrame';
import { addPlankLeaf } from './doorLeaf';
import { DADO, LIMEWASH } from './roomPaint';

/** Gạch tàu: square floor tiles of baked clay, in two shades. */
const TILE = { size: 0.56, colors: ['#BE6A4C', '#B15C41'], grout: '#8E4A37', joint: 0.02 } as const;
/** Where a window begins, over the paint that is wiped clean. */
const SILL = VERANDA_FLOOR + WINDOW.lift - DADO.height;
const CEILING = { boards: '#D9C39A', beam: 0.09, every: 1.15 } as const;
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
  /** What kind of house it is in: the ceiling is lower in some. */
  readonly model?: HouseModelId;
  /** Where along the rear wall there is a window. */
  readonly rear?: readonly number[];
  /** And where in the gable towards +X. */
  readonly gable?: number;
  /** Where along the rear wall there is a door to the yard, whose leaf opens towards +X. */
  readonly back?: number;
  /** A wall stands close to the front door on this side: that leaf opens along it. */
  readonly against?: 1 | -1;
}

/**
 * The inside of a country house that is `open`: one floor of tiles under the whole roof, and the
 * painted walls around it; whoever wants more than one room puts up an `addPartition`. The walls are
 * only seen from inside: their other side is that of the house. It goes where its house goes.
 */
export function addCountryRoom(
  world: WorldBuilder,
  { width, depth, model = 'gian', rear = [], gable, back, against, ...origin }: CountryRoomOptions,
): void {
  const { barsInside = false } = HOUSE_MODELS_BY_ID[model];
  world.place(origin, (prop) => {
    const frame = frameHouse(model, width, depth);
    addFloor(prop, frame, back);
    addInnerWalls(prop, frame, gable);
    addRearWall(prop, frame, rear, back);
    addOpenLeaves(prop, frame, against);
    if (back !== undefined) addBackLeaf(prop, back, depth / 2 - WALL);
    addCeiling(prop, frame);
    for (const side of [-1, 1])
      addWindowFrame(prop, (side * width) / 3, frame.front + WALL, barsInside);
    for (const x of rear) addWindowFrame(prop, x, depth / 2 - WALL, barsInside);
  });
  if (gable !== undefined)
    world.within(origin, () => {
      world.place(TOWARDS_GABLE, (prop) => {
        addWindowFrame(prop, gable, WALL - width / 2, barsInside);
      });
    });
}

function addFloor(
  prop: PropBuilder,
  { width, depth, front }: CountryHouseFrame,
  back: number | undefined,
): void {
  prop.solidBox(width, VERANDA_FLOOR, depth);
  const [wide, deep] = [width - WALL * 2, depth - WALL * 2];
  const flat = (geometry: BufferGeometry): BufferGeometry => geometry.rotateX(-Math.PI / 2);
  // Under the door as well, up to the veranda.
  prop.shape(flat(new PlaneGeometry(wide, deep)), TILE.grout, { y: VERANDA_FLOOR });
  const sill = { y: VERANDA_FLOOR + 0.001, z: front + WALL / 2 };
  prop.shape(flat(new PlaneGeometry(DOOR.width, WALL)), PALETTE.stone, sill);
  if (back !== undefined) {
    const behind = { x: back, y: sill.y, z: -sill.z };
    prop.shape(flat(new PlaneGeometry(BACK_DOOR.width, WALL)), PALETTE.stone, behind);
  }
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

/** Boards under the roof on beams of dark wood, from the front to the back. */
function addCeiling(prop: PropBuilder, { width, depth, wallHeight }: CountryHouseFrame): void {
  const [wide, deep] = [width - WALL * 2, depth - WALL * 2];
  const y = wallHeight - SKIN;
  prop.shape(new PlaneGeometry(wide, deep).rotateX(Math.PI / 2), CEILING.boards, { y });
  const count = Math.round(wide / CEILING.every);
  for (let beam = 0; beam <= count; beam += 1) {
    const x = (beam / count - 0.5) * (wide - CEILING.beam);
    const size = [CEILING.beam, CEILING.beam, deep] as const;
    prop.box(PALETTE.woodDark, ...size, { x, y: y - CEILING.beam }, 'wood');
  }
}

function addInnerWalls(
  prop: PropBuilder,
  { width, depth, front, wallHeight }: CountryHouseFrame,
  gable: number | undefined,
): void {
  const [wide, deep] = [width - WALL * 2, depth - WALL * 2];
  const far = width / 2 - WALL - SKIN;
  const whole: readonly Side[] = [
    { width: deep, x: -far, z: 0, yaw: Math.PI / 2 },
    { width: deep, x: far, z: 0, yaw: -Math.PI / 2 },
  ];
  const upper = wallHeight - DADO.height;
  for (const side of whole) {
    paint(prop, panel(side.width, DADO.height), DADO.color, side, 0);
    const window = side.x > 0 && gable !== undefined ? { x: gable, y: SILL } : undefined;
    paint(prop, panel(side.width, upper, window), LIMEWASH, side, DADO.height);
  }
  // The front one, on either side of the door and over it.
  const beside = (wide - DOOR.width) / 2;
  const z = front + WALL + SKIN;
  for (const side of [-1, 1]) {
    const at: Side = { width: beside, x: side * (DOOR.width / 2 + beside / 2), z, yaw: 0 };
    paint(prop, panel(beside, DADO.height), DADO.color, at, 0);
    const window = { x: (side * width) / 3 - at.x, y: SILL };
    paint(prop, panel(beside, upper, window), LIMEWASH, at, DADO.height);
  }
  const lintel = VERANDA_FLOOR + DOOR.height;
  const over: Side = { width: DOOR.width, x: 0, z, yaw: 0 };
  paint(prop, panel(DOOR.width, wallHeight - lintel), LIMEWASH, over, lintel);
}

/** The wall at the back, on both sides of the door in it, and over that. */
function addRearWall(
  prop: PropBuilder,
  frame: CountryHouseFrame,
  windows: readonly number[],
  back: number | undefined,
): void {
  const half = frame.width / 2 - WALL;
  if (back === undefined) {
    addRearPart(prop, frame, -half, half, windows);
    return;
  }
  const [left, right] = [back - BACK_DOOR.width / 2, back + BACK_DOOR.width / 2];
  addRearPart(
    prop,
    frame,
    -half,
    left,
    windows.filter((x) => x < back),
  );
  addRearPart(
    prop,
    frame,
    right,
    half,
    windows.filter((x) => x > back),
  );
  const lintel = VERANDA_FLOOR + BACK_DOOR.height;
  const z = frame.depth / 2 - WALL - SKIN;
  const over: Side = { width: BACK_DOOR.width, x: back, z, yaw: Math.PI };
  paint(prop, panel(over.width, frame.wallHeight - lintel), LIMEWASH, over, lintel);
}

/** A stretch of it, in as many pieces as there are windows in it. */
function addRearPart(
  prop: PropBuilder,
  { depth, wallHeight }: CountryHouseFrame,
  start: number,
  end: number,
  windows: readonly number[],
): void {
  const upper = wallHeight - DADO.height;
  const z = depth / 2 - WALL - SKIN;
  const sorted = [...windows].sort((one, other) => one - other);
  const edges = sorted.slice(1).map((x, index) => (x + (sorted[index] ?? x)) / 2);
  const corners = [start, ...edges, end];
  corners.slice(1).forEach((to, index) => {
    const from = corners[index] ?? start;
    const at: Side = { width: to - from, x: (from + to) / 2, z, yaw: Math.PI };
    paint(prop, panel(at.width, DADO.height), DADO.color, at, 0);
    const x = sorted[index];
    // It looks the other way than the panel was drawn.
    const window = x === undefined ? undefined : { x: at.x - x, y: SILL };
    paint(prop, panel(at.width, upper, window), LIMEWASH, at, DADO.height);
  });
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

/**
 * The two leaves of the door, folded back against the wall, their panels to the room; the one on the
 * side `against` which there is a wall stands straight into the room, along it.
 */
function addOpenLeaves(
  prop: PropBuilder,
  { front }: CountryHouseFrame,
  against: 1 | -1 | undefined,
): void {
  const wide = DOOR.width / 2 - 0.02;
  const z = front + WALL + 0.06;
  for (const side of [-1, 1]) {
    const y = VERANDA_FLOOR + 0.04;
    if (side === against) {
      const [x, deep] = [side * (DOOR.width / 2 + 0.08), front + WALL + 0.02 + wide / 2];
      const inner = x - side * 0.03;
      prop.box(PALETTE.bark, 0.05, DOOR.height - 0.08, wide, { x, y, z: deep }, 'wood');
      prop.box(PALETTE.wood, 0.02, 1, 0.5, { x: inner, y: y + 0.84, z: deep }, 'wood');
      prop.box(PALETTE.wood, 0.02, 0.5, 0.5, { x: inner, y: y + 0.16, z: deep }, 'wood');
      continue;
    }
    const x = side * (DOOR.width / 2 + 0.06 + wide / 2);
    prop.box(PALETTE.bark, wide, DOOR.height - 0.08, 0.05, { x, y, z }, 'wood');
    prop.box(PALETTE.wood, 0.5, 1, 0.02, { x, y: y + 0.84, z: z + 0.03 }, 'wood');
    prop.box(PALETTE.wood, 0.5, 0.5, 0.02, { x, y: y + 0.16, z: z + 0.03 }, 'wood');
  }
}

/** The one leaf of the back door, of planks: it stands straight into the kitchen, hung towards +X. */
function addBackLeaf(prop: PropBuilder, back: number, wall: number): void {
  const hinge = { x: back + BACK_DOOR.width / 2 + 0.06, y: VERANDA_FLOOR, z: wall - 0.03 };
  addPlankLeaf(prop, { ...hinge, yaw: -Math.PI / 2 });
}

/** A frame in the opening of a window, and `barred` if one is to look out between bars of wood. */
function addWindowFrame(prop: PropBuilder, x: number, z: number, barred: boolean): void {
  const { size, bars, lift } = WINDOW;
  const y = VERANDA_FLOOR + lift;
  for (const side of [-1, 1])
    prop.box(PALETTE.woodDark, 0.08, size + 0.16, 0.06, {
      x: x + side * (size / 2 + 0.04),
      y: y - 0.08,
      z,
    });
  for (const edge of [-0.08, size])
    prop.box(PALETTE.woodDark, size, 0.08, 0.06, { x, y: y + edge, z });
  if (!barred) return;
  for (let bar = 1; bar <= bars; bar += 1)
    prop.box(PALETTE.wood, 0.05, size, 0.04, { x: x - size / 2 + (bar / (bars + 1)) * size, y, z });
}
