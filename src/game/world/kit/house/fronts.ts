import { PALETTE } from '../../../../data/palette';
import type { PropBuilder } from '../../WorldBuilder';
import {
  DOOR,
  EAVE_UNDERSIDE,
  VERANDA_FLOOR,
  WALL,
  WINDOW,
  type CountryHouseFrame,
} from '../countryHouseFrame';
import { tube } from '../shapes';
import { windowsOf, type HouseModule, type HouseSite } from './site';
import { addPatch, addWindow } from './windows';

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
  // It laps over the ends of the wall, whose faces would show through it otherwise.
  const lap = 0.012;
  const post = frame + lap;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + frame / 2 - lap / 2);
    prop.box(PALETTE.woodDark, post, height + frame, depth, { x, y: VERANDA_FLOOR, z }, 'wood');
  }
  const lintel = { y: VERANDA_FLOOR + height - lap, z };
  prop.box(PALETTE.woodDark, width - lap * 2, post, depth, lintel, 'wood');
}

/** Strip of red paper with a line of gilded characters, pasted beside the door. */
function addCouplet(prop: PropBuilder, x: number, front: number): void {
  const y = VERANDA_FLOOR + 0.5;
  addPatch(prop, PALETTE.paperRed, [0.22, 1.5], { x, y, z: front - 0.02 });
  for (const lift of [0.22, 0.68, 1.14]) {
    addPatch(prop, PALETTE.gold, [0.1, 0.14], { x, y: y + lift, z: front - 0.032 });
  }
}

/** What every front has: the way in, its couplets, and the lamp that burns under the eaves. */
function addEntrance(prop: PropBuilder, { frame, open }: HouseSite, before = 0): void {
  const { front, edge } = frame;
  if (open) addDoorway(prop, front);
  else addDoor(prop, front);
  for (const side of [-1, 1])
    addCouplet(prop, side * (DOOR.width / 2 + DOOR.frame + 0.19), front - before);
  prop.glow({ y: EAVE_UNDERSIDE - 0.12, z: edge + 0.3 });
  prop.pool(3.1, { z: edge - 0.9 });
}

/**
 * The front wall behind the veranda, in three bays: a panelled double door between two red paper
 * couplets, and a barred window with open shutters on either side. At night there is light behind
 * the windows, and a lamp under the eaves. In an `open` house there is a way in instead of the door.
 */
export const shutteredFront: HouseModule = (world, site) => {
  const { frame, open } = site;
  world.place({}, (prop) => {
    addEntrance(prop, site);
    for (const side of [-1, 1])
      addWindow(
        prop,
        { x: (side * frame.width) / 3, wall: frame.front, out: -1 },
        windowsOf(site),
        open,
      );
  });
};

/** The same with iron before the windows; where a bay stands before the wall there is none. */
export const ironFront: HouseModule = (world, site) => {
  world.place({}, (prop) => {
    addEntrance(prop, site);
    for (const side of [-1, 1]) addIronWindow(prop, site, side);
  });
};
export const besideBayFront: HouseModule = (world, site) => {
  world.place({}, (prop) => {
    addEntrance(prop, site);
    addIronWindow(prop, site, -site.side);
    if (site.open) addIronWindow(prop, site, site.side);
  });
};
function addIronWindow(prop: PropBuilder, site: HouseSite, side: number): void {
  const { width, front } = site.frame;
  const spot = { x: (side * width) / 3, wall: front, out: -1 } as const;
  addWindow(prop, spot, windowsOf(site, 'iron'), site.open);
}

/** Cửa bảng khoa: leaves that fold away for a feast, four on either side of the door. */
const LEAF = { width: 0.5, count: 4, bars: 4 } as const;
const TIMBER = { frame: '#6B4026', panel: '#8C5732', board: '#7A4A2C', field: '#A06A3E' } as const;
/** Heights over the ground: of the sill, of the rail between panels and bars, and of the lintel. */
const LEVEL = { sill: 0.3, rail: VERANDA_FLOOR + WINDOW.lift, lintel: 2.3 } as const;
/** So far before the wall the boards stand. */
const BOARDS = 0.05;

/**
 * Mặt tiền nhà rường: the whole front of wood between round posts, and on either side of the door
 * four folding leaves, panels below and turned bars above.
 */
export const timberFront: HouseModule = (world, site) => {
  const { frame, open } = site;
  const { width, front, wallHeight, under } = frame;
  world.place({}, (prop) => {
    addEntrance(prop, site, BOARDS + 0.012);
    const top = Math.min(under(front) - 0.04, wallHeight);
    const way = DOOR.width / 2 + DOOR.frame;
    const z = front - BOARDS / 2;
    const over = VERANDA_FLOOR + DOOR.height + DOOR.frame;
    prop.box(TIMBER.board, way * 2, top - over, BOARDS, { y: over, z }, 'wood');
    for (const side of [-1, 1]) {
      const [from, to] = [way, width / 2];
      const window = width / 3;
      const half = (LEAF.width * LEAF.count) / 2;
      const [first, last] = [Math.max(window - half, from), Math.min(window + half, to)];
      const board = (start: number, end: number, y: number, high: number): void => {
        if (end - start < 0.02 || high <= 0) return;
        const at = { x: side * ((start + end) / 2), y, z };
        prop.box(TIMBER.board, end - start, high, BOARDS, at, 'wood');
      };
      board(from, first, VERANDA_FLOOR, LEVEL.lintel - VERANDA_FLOOR);
      board(last, to, VERANDA_FLOOR, LEVEL.lintel - VERANDA_FLOOR);
      board(from, to, LEVEL.lintel, top - LEVEL.lintel);
      board(first, last, VERANDA_FLOOR, LEVEL.rail - VERANDA_FLOOR);
      const beam = { x: side * ((from + to) / 2), y: LEVEL.lintel - 0.08, z: z - 0.03 };
      prop.box(TIMBER.frame, to - from, 0.14, 0.1, beam, 'wood');
      prop.box(TIMBER.frame, to - from, 0.12, 0.1, { ...beam, y: VERANDA_FLOOR }, 'wood');
      for (let leaf = 0; leaf < LEAF.count; leaf += 1)
        addLeaf(prop, side * (window - half + (leaf + 0.5) * LEAF.width), front, {
          // Behind the two in the middle is the window of an open house.
          clear: open && (leaf === 1 || leaf === 2),
          wide: Math.min(LEAF.width, (last - first) / LEAF.count),
        });
      for (const x of [way + 0.02, to - 0.09]) {
        const post = tube(
          [side * x, VERANDA_FLOOR, front - 0.05],
          [side * x, top, front - 0.05],
          0.085,
          8,
          0.075,
        );
        prop.shape(post, TIMBER.frame);
      }
      const pane = { x: side * window, y: LEVEL.rail, z: front - BOARDS - 0.014 };
      prop.pane(half * 2 - 0.1, LEVEL.lintel - LEVEL.rail - 0.1, pane);
    }
  });
};

/** One leaf: a carved panel between two rails, and bars over it. */
function addLeaf(
  prop: PropBuilder,
  x: number,
  front: number,
  { clear, wide }: { readonly clear: boolean; readonly wide: number },
): void {
  const { sill, rail, lintel } = LEVEL;
  const z = front - BOARDS - 0.02;
  if (!clear)
    addPatch(prop, PALETTE.soil, [wide, lintel - rail], { x, y: rail, z: front - BOARDS - 0.01 });
  prop.box(TIMBER.panel, wide - 0.1, rail - sill - 0.1, 0.03, { x, y: sill, z }, 'wood');
  const field = { x, y: sill + 0.1, z: z - 0.02 };
  prop.box(TIMBER.field, wide - 0.22, rail - sill - 0.3, 0.02, field, 'wood');
  prop.box(TIMBER.frame, wide, 0.08, 0.07, { x, y: rail - 0.08, z }, 'wood');
  for (const side of [-1, 1]) {
    const stile = { x: x + side * (wide / 2 - 0.025), y: sill - 0.05, z };
    prop.box(TIMBER.frame, 0.05, lintel - sill, 0.06, stile, 'wood');
  }
  for (let bar = 1; bar <= LEAF.bars; bar += 1) {
    const across = x + (bar / (LEAF.bars + 1) - 0.5) * (wide - 0.06);
    prop.shape(tube([across, rail, z], [across, lintel - 0.08, z], 0.015, 5), TIMBER.field);
  }
}

/** How a blind of bamboo hangs from the lintel, and how far a stick holds it out. */
const BLIND = { width: 1.16, height: 1.1, out: 0.4, culms: 9 } as const;

/**
 * Mặt tiền nhà lá: windows with bars of bamboo and a blind of split bamboo instead of shutters: the
 * one on the side of the house is propped up on a stick, the other one is pushed aside.
 */
export const wattleFront: HouseModule = (world, site) => {
  const { frame, open, side, solid } = site;
  world.place({}, (prop) => {
    addEntrance(prop, site);
    for (const which of [side, -side]) {
      const x = (which * frame.width) / 3;
      addLattice(prop, x, frame, open);
      if (which === side) {
        addBlind(prop, x, frame.front, BLIND.out);
        // Whoever walks along the veranda goes round it, between it and the posts.
        const deep = BLIND.out + 0.02;
        const at = { x, y: VERANDA_FLOOR + WINDOW.lift - 0.05, z: frame.front - deep / 2 };
        if (solid) prop.solidBox(BLIND.width, 1.4, deep, at);
      } else {
        // As far as the paper beside the door, which it must not cover.
        const room = Math.abs(x) - BLIND.width / 2 - 1.2;
        addBlind(prop, x - which * Math.min(room, 0.96), frame.front, 0);
      }
    }
  });
};

/** A window in clay: an uneven frame of branches, and culms of bamboo to look out between. */
function addLattice(
  prop: PropBuilder,
  x: number,
  { front }: CountryHouseFrame,
  open: boolean,
): void {
  const y = VERANDA_FLOOR + WINDOW.lift;
  const half = WINDOW.size / 2;
  const z = front - 0.03;
  if (!open) addPatch(prop, PALETTE.soil, [half * 2, half * 2], { x, y, z: front - 0.055 });
  for (const at of [-half - 0.03, half + 0.03])
    prop.shape(
      tube([x + at, y - 0.12, z], [x + at, y + half * 2 + 0.12, z], 0.05, 7),
      PALETTE.bark,
    );
  for (const at of [y - 0.04, y + half * 2 + 0.04])
    prop.shape(tube([x - half - 0.14, at, z], [x + half + 0.14, at, z], 0.05, 7), PALETTE.bark);
  prop.pane(half * 2, half * 2, { x, y, z: front - 0.058 });
  for (let bar = 1; bar <= WINDOW.bars; bar += 1) {
    const across = x - half + (bar / (WINDOW.bars + 1)) * half * 2;
    const culm = tube([across, y, z - 0.035], [across, y + half * 2, z - 0.035], 0.024, 6);
    prop.shape(culm, PALETTE.bambooOld);
  }
}

/** Liếp tre: culms split and laid side by side, hung from the lintel and held `out` by a stick. */
function addBlind(prop: PropBuilder, x: number, front: number, out: number): void {
  const top = VERANDA_FLOOR + WINDOW.lift + WINDOW.size + 0.1;
  const drop = Math.sqrt(BLIND.height ** 2 - out ** 2);
  const near = front - (out > 0 ? 0.07 : 0.04);
  const far = near - out;
  const foot = top - drop;
  for (let culm = 0; culm < BLIND.culms; culm += 1) {
    const across = x + ((culm + 0.5) / BLIND.culms - 0.5) * BLIND.width;
    const color = culm % 2 === 0 ? PALETTE.bambooOld : PALETTE.straw;
    prop.shape(tube([across, foot, far], [across, top, near], 0.066, 6), color);
  }
  for (const share of [0.12, 0.88]) {
    const [y, z] = [foot + drop * share, far + out * share - 0.05];
    const batten = tube([x - BLIND.width / 2, y, z], [x + BLIND.width / 2, y, z], 0.026, 5);
    prop.shape(batten, PALETTE.bark);
  }
  if (out > 0)
    prop.shape(
      tube(
        [x + 0.3, VERANDA_FLOOR + WINDOW.lift, front - 0.05],
        [x + 0.26, foot + 0.05, far + 0.02],
        0.02,
        5,
      ),
      PALETTE.bark,
    );
}
