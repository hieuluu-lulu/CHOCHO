import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { CLASS_DOOR, CLASS_WINDOW, CLASSROOM } from './classroomLayout';
import { VERANDA_FLOOR, WALL, type CountryHouseFrame } from './countryHouseFrame';

const TRIM = PALETTE.wallWhite;
/** The bricks at the foot of the walls show this high. */
const FOOTING = 0.42;

/** A piece of the front wall, from one spot along it to another, and from one height to another. */
type Piece = readonly [from: number, to: number, low: number, high: number];

/**
 * The outside of the classroom that one can go into, `middle` along its row: the wall behind it,
 * and the front one with a doorway and barred windows that one can look through. On either side
 * it has the walls of its neighbours.
 */
export function addOpenClassroom(
  prop: PropBuilder,
  { front, depth, wallHeight, top }: CountryHouseFrame,
  middle: number,
  color: string,
): void {
  const { width } = CLASSROOM;
  const [from, to] = [middle - width / 2, middle + width / 2];
  const behind = { x: middle, z: depth / 2 - WALL / 2 };
  prop.solidBox(width, wallHeight, WALL, behind);
  prop.box(color, width, wallHeight, WALL, behind, 'plaster');
  prop.box(PALETTE.brick, width, FOOTING, WALL + 0.06, behind, 'plaster');

  const z = front + WALL / 2;
  const [left, right] = [
    middle + CLASS_DOOR.x - CLASS_DOOR.width / 2,
    middle + CLASS_DOOR.x + CLASS_DOOR.width / 2,
  ];
  for (const [start, end] of [
    [from, left],
    [right, to],
  ] as const) {
    const at = { x: (start + end) / 2, z };
    prop.solidBox(end - start, wallHeight, WALL, at);
    prop.box(PALETTE.brick, end - start, FOOTING, WALL + 0.06, at, 'plaster');
  }
  const lintel = VERANDA_FLOOR + CLASS_DOOR.height;
  prop.solidBox(CLASS_DOOR.width, wallHeight - lintel, WALL, {
    x: middle + CLASS_DOOR.x,
    y: lintel,
    z,
  });
  for (const [start, end, low, high] of piecesOf(middle, wallHeight))
    prop.box(color, end - start, high - low, WALL, { x: (start + end) / 2, y: low, z }, 'plaster');
  // Whoever is in there is under the roof.
  prop.solidBox(width, top - wallHeight, depth, { x: middle, y: wallHeight });

  addDoorFrame(prop, middle + CLASS_DOOR.x, z);
  for (const across of CLASS_WINDOW.at) addBarredWindow(prop, middle + across, z);
}

/** What is left of the front wall round the door and the windows. */
function piecesOf(middle: number, height: number): Piece[] {
  const openings = [
    ...CLASS_WINDOW.at.map((x) => ({
      x,
      wide: CLASS_WINDOW.width,
      low: VERANDA_FLOOR + CLASS_WINDOW.sill,
      high: VERANDA_FLOOR + CLASS_WINDOW.sill + CLASS_WINDOW.height,
    })),
    { x: CLASS_DOOR.x, wide: CLASS_DOOR.width, low: 0, high: VERANDA_FLOOR + CLASS_DOOR.height },
  ].sort((one, other) => one.x - other.x);
  const pieces: Piece[] = [];
  let at = middle - CLASSROOM.width / 2;
  for (const { x, wide, low, high } of openings) {
    const [start, end] = [middle + x - wide / 2, middle + x + wide / 2];
    pieces.push([at, start, 0, height], [start, end, high, height]);
    if (low > 0) pieces.push([start, end, 0, low]);
    at = end;
  }
  pieces.push([at, middle + CLASSROOM.width / 2, 0, height]);
  return pieces;
}

function addDoorFrame(prop: PropBuilder, x: number, z: number): void {
  const { width, height } = CLASS_DOOR;
  const deep = WALL + 0.06;
  for (const side of [-1, 1])
    prop.box(TRIM, 0.09, height + 0.09, deep, {
      x: x + side * (width / 2 + 0.02),
      y: VERANDA_FLOOR,
      z,
    });
  prop.box(TRIM, width + 0.13, 0.09, deep, { x, y: VERANDA_FLOOR + height, z });
}

/** One looks in between the bars. */
function addBarredWindow(prop: PropBuilder, x: number, z: number): void {
  const { width, height, sill } = CLASS_WINDOW;
  const y = VERANDA_FLOOR + sill;
  const deep = WALL + 0.06;
  for (const side of [-1, 1])
    prop.box(TRIM, 0.08, height + 0.16, deep, {
      x: x + side * (width / 2 + 0.03),
      y: y - 0.08,
      z,
    });
  for (const edge of [-0.08, height])
    prop.box(TRIM, width + 0.14, 0.08, deep, { x, y: y + edge, z });
  for (let bar = 0; bar < 5; bar += 1)
    prop.box(PALETTE.shutter, 0.03, height, 0.03, {
      x: x + ((bar + 0.5) / 5 - 0.5) * width,
      y,
      z,
    });
  prop.box(PALETTE.shutter, width, 0.04, 0.035, { x, y: y + height / 2, z });
  // The shutters are folded back against the wall outside.
  for (const side of [-1, 1])
    prop.box(
      PALETTE.shutter,
      0.2,
      height,
      0.04,
      { x: x + side * (width / 2 + 0.17), y, z: z - WALL / 2 - 0.04 },
      'wood',
    );
}
