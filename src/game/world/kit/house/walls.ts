import { PALETTE } from '../../../../data/palette';
import type { PropBuilder } from '../../WorldBuilder';
import {
  BACK_DOOR,
  DOOR,
  VERANDA_FLOOR,
  WALL,
  WINDOW,
  type CountryHouseFrame,
} from '../countryHouseFrame';
import { createEarthWalls } from '../earthWalls';
import { tube } from '../shapes';
import { HOUSE_PAINTS, windowsOf, type HouseModule, type HouseSite } from './site';
import { addWindow, type WindowStyle } from './windows';

/** The walls stand on a footing of concrete that shows this high. */
const FOOTING = 0.26;
/** A band of oil paint along the foot of a wall is easier to keep clean. */
const BAND = 0.56;
/** What looks towards -Z looks out of the gable towards +X then, and its X runs along Z. */
export const TOWARDS_GABLE = { yaw: -Math.PI / 2 } as const;

/** What walls are made of, and what is seen of them along the ground. */
interface Finish {
  readonly color: string;
  readonly foot: { readonly color: string; readonly height: number; readonly out: number };
}

/** A piece of wall that is seen: so wide, from `y` up, its middle so far along the wall. */
interface Piece {
  readonly along: number;
  readonly wide: number;
  readonly y: number;
  readonly high: number;
}

/** What is left of a wall round the openings of its windows. */
function piecesOf(from: number, to: number, height: number, windows: readonly number[]): Piece[] {
  const pieces: Piece[] = [];
  const add = (start: number, end: number, y: number, top: number): void => {
    pieces.push({ along: (start + end) / 2, wide: end - start, y, high: top - y });
  };
  const sill = VERANDA_FLOOR + WINDOW.lift;
  let at = from;
  for (const window of [...windows].sort((one, other) => one - other)) {
    const [left, right] = [window - WINDOW.size / 2, window + WINDOW.size / 2];
    add(at, left, 0, height);
    add(left, right, 0, sill);
    add(left, right, sill + WINDOW.size, height);
    at = right;
  }
  add(at, to, 0, height);
  return pieces;
}

/**
 * Four walls with a doorway in the front one and openings for the windows, each standing on its
 * footing, and what is over them. Nobody climbs through a window.
 */
function addOpenWalls(
  prop: PropBuilder,
  { frame, rear, gable, back }: HouseSite,
  finish: Finish,
): void {
  const { width, depth, front, wallHeight, top } = frame;
  const { color, foot } = finish;
  const more = foot.out * 2;
  const [half, door] = [width / 2, DOOR.width / 2];
  const alongX = (from: number, to: number, z: number, windows: readonly number[] = []): void => {
    const [x, wide] = [(from + to) / 2, to - from];
    prop.solidBox(wide, wallHeight, WALL, { x, z });
    for (const { along, wide: part, y, high } of piecesOf(from, to, wallHeight, windows))
      prop.box(color, part, high, WALL, { x: along, y, z }, 'plaster');
    // The footing goes round the corners of the house, but not into the doorway.
    const [start, end] = [
      from === -half ? from - foot.out : from,
      to === half ? to + foot.out : to,
    ];
    const at = { x: (start + end) / 2, z };
    prop.box(foot.color, end - start, foot.height, WALL + more, at, 'plaster');
  };
  const alongZ = (x: number, windows: readonly number[] = []): void => {
    const deep = depth - WALL * 2;
    prop.solidBox(WALL, wallHeight, deep, { x });
    for (const { along, wide: part, y, high } of piecesOf(-deep / 2, deep / 2, wallHeight, windows))
      prop.box(color, WALL, high, part, { x, y, z: along }, 'plaster');
    prop.box(foot.color, WALL + more, foot.height, deep + more, { x }, 'plaster');
  };
  /** What is over a doorway of the front wall or the rear one, whose middle is at `z`. */
  const over = (x: number, wide: number, high: number, z: number): void => {
    const at = { x, y: VERANDA_FLOOR + high, z };
    prop.solidBox(wide, wallHeight - at.y, WALL, at);
    prop.box(color, wide, wallHeight - at.y, WALL, at, 'plaster');
  };
  const behind = depth / 2 - WALL / 2;
  if (back === undefined) alongX(-half, half, behind, rear);
  else {
    const [left, right] = [back - BACK_DOOR.width / 2, back + BACK_DOOR.width / 2];
    const before = (x: number): boolean => x < back;
    alongX(-half, left, behind, rear.filter(before));
    alongX(
      right,
      half,
      behind,
      rear.filter((x) => !before(x)),
    );
    over(back, BACK_DOOR.width, BACK_DOOR.height, behind);
    addBackFrame(prop, back, depth / 2);
  }
  alongZ(WALL / 2 - half);
  alongZ(half - WALL / 2, gable === undefined ? [] : [gable]);
  alongX(-half, -door, front + WALL / 2, [-width / 3]);
  alongX(door, half, front + WALL / 2, [width / 3]);
  over(0, DOOR.width, DOOR.height, front + WALL / 2);
  prop.solidBox(width, top - wallHeight, depth, { y: wallHeight });
}

/** The posts and the beam round the back door, a hand's breadth out from the wall on both sides. */
function addBackFrame(prop: PropBuilder, x: number, wall: number): void {
  const { width, height, frame } = BACK_DOOR;
  const [deep, z] = [WALL + 0.05, wall - WALL / 2];
  for (const side of [-1, 1]) {
    const at = { x: x + side * (width / 2 - frame / 2 + 0.03), y: 0, z };
    prop.box(PALETTE.woodDark, frame, VERANDA_FLOOR + height, deep, at, 'wood');
  }
  // One steps over a block of stone; the floor of the room begins behind it.
  const sill = VERANDA_FLOOR - 0.004;
  prop.box(PALETTE.stone, width, sill, deep, { x, z }, 'plaster');
  const beam = { x, y: VERANDA_FLOOR + height - frame + 0.03, z };
  prop.box(PALETTE.woodDark, width + 0.14, frame, deep, beam, 'wood');
}

/** The windows at the back and in the gable. */
const addOtherWindows = (
  world: Parameters<HouseModule>[0],
  { frame, rear, gable, open }: HouseSite,
  style: WindowStyle,
): void => {
  if (rear.length > 0)
    world.place({}, (prop) => {
      for (const x of rear) addWindow(prop, { x, wall: frame.depth / 2, out: 1 }, style, open);
    });
  if (gable !== undefined)
    world.place(TOWARDS_GABLE, (prop) => {
      addWindow(prop, { x: gable, wall: -frame.width / 2, out: -1 }, style, open);
    });
};

function addBody(prop: PropBuilder, site: HouseSite, finish: Finish): void {
  const { frame, open, solid } = site;
  const { width, depth, wallHeight, top } = frame;
  if (open) {
    addOpenWalls(prop, site, finish);
    return;
  }
  if (solid) prop.solidBox(width, top, depth);
  const { color, foot } = finish;
  const more = foot.out * 2;
  prop.box(color, width, wallHeight, depth, {}, 'plaster');
  prop.box(foot.color, width + more, foot.height, depth + more, {}, 'plaster');
}

/** Tường quét vôi: walls of limewashed plaster on a footing of concrete. */
export const plasterWalls: HouseModule = (world, site) => {
  world.place({}, (prop) => {
    const foot = { color: PALETTE.concrete, height: FOOTING, out: 0.04 };
    addBody(prop, site, { color: site.look.wall, foot });
  });
  addOtherWindows(world, site, windowsOf(site));
};

/** The same, with a band of the colour of the shutters round its foot, and iron in its windows. */
export const paintedWalls: HouseModule = (world, site) => {
  world.place({}, (prop) => {
    const { band } = HOUSE_PAINTS[site.look.paint];
    addBody(prop, site, { color: site.look.wall, foot: { color: band, height: BAND, out: 0.025 } });
  });
  addOtherWindows(world, site, windowsOf(site, 'iron'));
};

/** Vách đất: clay on a wattle of bamboo between posts, washed by the rain. */
export const earthWalls: HouseModule = (world, site) => {
  const { frame, open, solid } = site;
  const { width, depth, wallHeight, top } = frame;
  world.place({}, (prop) => {
    if (open) {
      const foot = { color: PALETTE.dirt, height: FOOTING, out: 0.035 };
      addOpenWalls(prop, site, { color: PALETTE.earthWall, foot });
      addCornerPosts(prop, frame);
    } else {
      if (solid) prop.solidBox(width, top, depth);
      prop.shape(createEarthWalls(width, wallHeight, depth), PALETTE.earthWall, {}, 'plaster');
    }
  });
  addOtherWindows(world, site, windowsOf(site));
};

/** Round posts that the corners of the clay lean on. */
function addCornerPosts(prop: PropBuilder, { width, depth, wallHeight }: CountryHouseFrame): void {
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const [x, z] = [side * (width / 2 - 0.04), end * (depth / 2 - 0.04)];
      prop.shape(tube([x, 0, z], [x, wallHeight, z], 0.1, 8, 0.085), PALETTE.bark);
    }
}
