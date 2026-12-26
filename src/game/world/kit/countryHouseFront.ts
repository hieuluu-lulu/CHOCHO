import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import {
  DOOR,
  EAVE_UNDERSIDE,
  VERANDA_FLOOR,
  WALL,
  WINDOW,
  type CountryHouseFrame,
} from './countryHouseFrame';

const SHUTTER = { width: 0.5, height: 1.04 };

/**
 * The front wall behind the veranda, in three bays: a panelled double door between two red paper
 * couplets, and a barred window with open shutters on either side. At night there is light behind
 * the windows, and a lamp under the eaves. In an `open` house there is a way in instead of the door.
 */
export function addCountryFront(
  prop: PropBuilder,
  { front, edge, width }: CountryHouseFrame,
  open = false,
): void {
  if (open) addDoorway(prop, front);
  else addDoor(prop, front);
  for (const side of [-1, 1]) {
    addCouplet(prop, side * (DOOR.width / 2 + DOOR.frame + 0.19), front);
    addWindow(prop, (side * width) / 3, front, -1, open);
  }
  prop.glow({ y: EAVE_UNDERSIDE - 0.12, z: edge + 0.3 });
  prop.pool(3.1, { z: edge - 0.9 });
}

function addDoor(prop: PropBuilder, front: number): void {
  const y = VERANDA_FLOOR;
  const outer = DOOR.width + DOOR.frame * 2;
  prop.box(PALETTE.woodDark, outer, DOOR.height + DOOR.frame, 0.07, { y, z: front - 0.02 }, 'wood');
  prop.box(PALETTE.woodDark, outer, 0.1, 0.12, { y, z: front - 0.06 }, 'wood');
  for (const side of [-1, 1]) {
    const x = (side * DOOR.width) / 4;
    const leaf = { x, y: y + 0.06, z: front - 0.05 };
    prop.box(PALETTE.bark, DOOR.width / 2 - 0.02, DOOR.height - 0.08, 0.05, leaf, 'wood');
    // Two sunk panels per leaf, a tall one over a square one.
    prop.box(PALETTE.wood, 0.5, 1.0, 0.02, { x, y: y + 0.88, z: front - 0.08 }, 'wood');
    prop.box(PALETTE.wood, 0.5, 0.5, 0.02, { x, y: y + 0.2, z: front - 0.08 }, 'wood');
    prop.box(PALETTE.gold, 0.05, 0.09, 0.03, { x: side * 0.07, y: y + 0.98, z: front - 0.1 });
  }
}

/** The frame of a door that stands open, as deep as the wall. */
function addDoorway(prop: PropBuilder, front: number): void {
  const { width, height, frame } = DOOR;
  const z = front + WALL / 2 - 0.02;
  const depth = WALL + 0.06;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + frame / 2);
    prop.box(PALETTE.woodDark, frame, height + frame, depth, { x, y: VERANDA_FLOOR, z }, 'wood');
  }
  prop.box(PALETTE.woodDark, width, frame, depth, { y: VERANDA_FLOOR + height, z }, 'wood');
}

/** Strip of red paper with a line of gilded characters, pasted beside the door. */
function addCouplet(prop: PropBuilder, x: number, front: number): void {
  const y = VERANDA_FLOOR + 0.5;
  prop.box(PALETTE.paperRed, 0.22, 1.5, 0.02, { x, y, z: front - 0.01 });
  for (const lift of [0.22, 0.68, 1.14]) {
    prop.box(PALETTE.gold, 0.1, 0.14, 0.01, { x, y: y + lift, z: front - 0.022 });
  }
}

/**
 * Unglazed window with turned wooden bars; its louvred shutters lie open against the wall, which
 * looks towards -Z or +Z. It is dark behind it, unless the house is one that one can look into.
 */
export function addWindow(
  prop: PropBuilder,
  x: number,
  wall: number,
  out: -1 | 1,
  open = false,
): void {
  const before = (meters: number): number => wall + out * meters;
  const y = VERANDA_FLOOR + WINDOW.lift;
  const { size } = WINDOW;
  if (open) {
    // Round an opening, through which one sees into the room.
    for (const side of [-1, 1]) {
      const post = { x: x + side * (size / 2 + 0.04), y: y - 0.08, z: before(0.02) };
      prop.box(PALETTE.woodDark, 0.08, size + 0.16, 0.06, post);
    }
    for (const edge of [-0.08, size])
      prop.box(PALETTE.woodDark, size, 0.08, 0.06, { x, y: y + edge, z: before(0.02) });
  } else {
    const frame = { x, y: y - 0.08, z: before(0.02) };
    prop.box(PALETTE.woodDark, size + 0.16, size + 0.16, 0.06, frame);
    prop.box(PALETTE.soil, size, size, 0.02, { x, y, z: before(0.045) });
  }
  prop.pane(size, size, { x, y, z: before(0.06), yaw: out < 0 ? 0 : Math.PI });
  for (let bar = 1; bar <= WINDOW.bars; bar += 1) {
    const across = x - size / 2 + (bar / (WINDOW.bars + 1)) * size;
    prop.box(PALETTE.wood, 0.05, size, 0.05, { x: across, y, z: before(0.07) });
  }
  prop.box(PALETTE.stone, size + 0.34, 0.06, 0.1, { x, y: y - 0.14, z: before(0.04) });

  for (const side of [-1, 1]) {
    const across = x + side * (size / 2 + 0.08 + SHUTTER.width / 2);
    const lift = y + (size - SHUTTER.height) / 2;
    prop.box(PALETTE.shutter, SHUTTER.width, SHUTTER.height, 0.04, {
      x: across,
      y: lift,
      z: before(0.02),
    });
    for (const slat of [0.2, 0.5, 0.8]) {
      const at = { x: across, y: lift + slat * SHUTTER.height, z: before(0.045) };
      prop.box(PALETTE.turquoiseDeep, SHUTTER.width - 0.1, 0.035, 0.02, at);
    }
  }
}
