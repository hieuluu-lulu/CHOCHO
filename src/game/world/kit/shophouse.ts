import { BoxGeometry, CylinderGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyRidgeUv } from '../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addClump } from '../foliage/clump';
import { addBlossom } from './blossom';
import { addCanvas } from './canvas';
import { createPitchedRoof } from './countryParts';
import { addLettering } from './lettering';
import { addShopGoods, type ShopGoods } from './shopGoods';
import { turned } from './shapes';
import { addLantern } from './streetLife';
import { addRidgeTiles, addTileEnds } from './tiles';

/** Height of the open shop, and of every floor above it. */
const SHOP = 3.05;
const FLOOR = 2.7;
/** How far the shop is open towards the street. */
const RECESS = 1.9;
const WALL = 0.18;
const SIGN = { height: 0.6, letter: 0.36 } as const;
const AWNING = { out: 1.25, top: 2.3, drop: 0.4, stripe: 0.42 } as const;
/** Profile of a turned baluster, from the slab to the rail. */
const BALUSTER = [
  [0.05, 0],
  [0.028, 0.12],
  [0.055, 0.3],
  [0.026, 0.6],
  [0.045, 0.75],
] as const;
const PARAPET = 0.55;
const BALCONY = { depth: 0.75, rail: 0.85 } as const;

export interface ShophouseOptions extends Offset {
  readonly width: number;
  readonly depth: number;
  /** Floors in all: the shop and what is above it. */
  readonly floors: 1 | 2 | 3;
  readonly wall: string;
  readonly trim: string;
  /** Colours of the awning's stripes and of the board with the name. */
  readonly awning: string;
  readonly board: string;
  readonly name: string;
  readonly goods: ShopGoods;
  readonly roof: 'flat' | 'gable';
  /** The side wall that can be seen from a lane, with windows in it: -1 for the one at -X. */
  readonly open?: readonly (-1 | 1)[];
}

/**
 * Nhà phố: a narrow town house with an open shop on its ground floor, its front towards -Z. The
 * goods stand in the opening under a striped awning and a painted name; above are a balcony with
 * flowers and tall shuttered doors. Nobody walks into the shop: what is sold is in the way.
 */
export function addShophouse(
  world: WorldBuilder,
  {
    width,
    depth,
    floors,
    wall,
    trim,
    awning,
    board,
    name,
    goods,
    roof,
    open: sides = [],
    ...origin
  }: ShophouseOptions,
): void {
  const front = -depth / 2;
  const top = SHOP + (floors - 1) * FLOOR;
  world.place(origin, (prop) => {
    const behind = { z: RECESS / 2 };
    const rise = roof === 'gable' ? depth * 0.27 : PARAPET;
    prop.solidBox(width, top + rise, depth - RECESS, behind);
    prop.solidBox(width, top - SHOP + rise, depth, { y: SHOP });
    prop.barrierBox(width, SHOP, RECESS, { z: front + RECESS / 2 });

    prop.box(wall, width, SHOP, depth - RECESS, behind, 'plaster');
    const open = { z: front + RECESS / 2 };
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - WALL / 2);
      prop.box(wall, WALL, SHOP, RECESS, { ...open, x }, 'plaster');
    }
    // Inside: tiles, a pale back wall, and the ceiling in the shade.
    const inner = width - WALL * 2;
    prop.box('#C9785A', inner, 0.06, RECESS, open);
    prop.box('#F1E2C0', inner, SHOP - 0.06, 0.03, { y: 0.06, z: front + RECESS - 0.02 });
    prop.box(PALETTE.woodDark, inner, 0.05, RECESS, { ...open, y: SHOP - 0.06 });
    if (floors > 1) prop.box(wall, width, top - SHOP, depth, { y: SHOP }, 'plaster');

    // Pilasters up both sides, and a band at every floor; they end where the side walls begin.
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - 0.1);
      prop.box(trim, 0.2, top, 0.12, { x, z: front - 0.06 }, 'plaster');
      prop.box(PALETTE.concrete, 0.24, 0.5, 0.18, { x, z: front - 0.05 }, 'plaster');
    }
    for (let floor = 1; floor <= floors; floor += 1) {
      const y = SHOP + (floor - 1) * FLOOR - 0.06;
      prop.box(trim, width, 0.16, 0.2, { y, z: front - 0.1 }, 'plaster');
    }
    addSign(prop, name, width, front, board);
    addCanvas(prop, {
      width: width - 0.1,
      back: front - 0.1,
      edge: front - AWNING.out,
      high: AWNING.top,
      low: AWNING.top - AWNING.drop,
      color: awning,
      stripe: AWNING.stripe,
      valance: 0.22,
    });
    for (let floor = 1; floor < floors; floor += 1)
      addStorey(prop, width, SHOP + (floor - 1) * FLOOR, front, trim, floor);
    for (const side of sides) addSideWindows(prop, side, width, depth, floors, trim);
    // The camera stays out from under the awning and off the balconies.
    prop.solidBox(width, SHOP - AWNING.top + 0.3, AWNING.out, {
      y: AWNING.top - 0.3,
      z: front - AWNING.out / 2,
    });
    if (floors > 1)
      prop.solidBox(width - 0.5, top - SHOP, BALCONY.depth, {
        y: SHOP,
        z: front - BALCONY.depth / 2,
      });
    prop.glow({ y: AWNING.top - 0.12, z: front - 0.2 });
    prop.pool(width * 0.62, { z: front - 1.1 });
    if (roof === 'gable') addGable(prop, width, depth, top, trim);
    else addParapet(prop, width, depth, top, wall, trim);
  });
  world.within(origin, () => {
    world.place({ z: front }, (prop) => {
      addShopGoods(prop, goods, width / 2 - WALL);
    });
  });
}

/** The board with the name, over the awning, as large as the house is wide. */
function addSign(
  prop: PropBuilder,
  name: string,
  width: number,
  front: number,
  board: string,
): void {
  const y = SHOP - 0.1 - SIGN.height;
  const z = front - 0.1;
  prop.box(board, width - 0.44, SIGN.height, 0.1, { y, z });
  prop.box(PALETTE.gold, width - 0.36, 0.05, 0.14, { y: y - 0.02, z });
  prop.box(PALETTE.gold, width - 0.36, 0.05, 0.14, { y: y + SIGN.height - 0.03, z });
  const letter = Math.min(SIGN.letter, (width - 0.9) / (name.length * 0.82));
  addLettering(prop, name, {
    x: 0,
    y: y + (SIGN.height - letter) / 2 - 0.01,
    z: z - 0.05,
    height: letter,
    color: PALETTE.sunlitCream,
    depth: 0.04,
  });
}

/** A floor over the shop: tall doors between open shutters, and a balcony with flowers. */
function addStorey(
  prop: PropBuilder,
  width: number,
  y: number,
  front: number,
  trim: string,
  floor: number,
): void {
  const doors = width > 4.7 ? [-1.15, 1.15] : [0];
  for (const x of doors) {
    prop.box(trim, 1.12, 2.02, 0.1, { x, y: y + 0.1, z: front - 0.02 }, 'plaster');
    prop.box(PALETTE.glass, 0.86, 1.86, 0.12, { x, y: y + 0.12, z: front - 0.03 });
    prop.pane(0.86, 1.86, { x, y: y + 0.12, z: front - 0.093 });
    prop.box(PALETTE.sunlitCream, 0.05, 1.86, 0.14, { x, y: y + 0.12, z: front - 0.03 });
    prop.box(PALETTE.sunlitCream, 0.86, 0.05, 0.14, { x, y: y + 1.45, z: front - 0.03 });
    prop.box(trim, 1.3, 0.12, 0.24, { x, y: y + 2.12, z: front - 0.08 }, 'plaster');
    for (const side of [-1, 1]) {
      const shutter = { x: x + side * 0.76, z: front - 0.05 };
      prop.box(floor % 2 ? PALETTE.shutter : '#B5773F', 0.42, 1.86, 0.06, {
        ...shutter,
        y: y + 0.12,
      });
      for (const slat of [0.34, 0.72, 1.1, 1.48])
        prop.box(floor % 2 ? PALETTE.turquoiseDeep : PALETTE.woodDark, 0.3, 0.2, 0.08, {
          ...shutter,
          y: y + slat,
        });
    }
  }
  const across = width - 0.5;
  const z = front - BALCONY.depth / 2 - 0.05;
  const edge = front - BALCONY.depth;
  prop.box(PALETTE.stone, across, 0.12, BALCONY.depth + 0.1, { y: y - 0.02, z }, 'plaster');
  prop.box(PALETTE.wallWhite, across, 0.08, 0.12, { y: y + BALCONY.rail, z: edge });
  for (const side of [-1, 1])
    prop.box(PALETTE.wallWhite, 0.08, 0.08, BALCONY.depth, {
      x: side * (across / 2 - 0.04),
      y: y + BALCONY.rail,
      z,
    });
  const balusters = Math.round(across / 0.34);
  for (let index = 0; index <= balusters; index += 1)
    prop.shape(turned(BALUSTER, 5), PALETTE.wallWhite, {
      x: (index / balusters - 0.5) * (across - 0.12),
      y: y + 0.1,
      z: edge,
    });
  // Bougainvillea that spills over the rail.
  const flowers = ['#D8437F', '#EF7F3A', '#F2C53D'][floor % 3] ?? '#D8437F';
  for (const [at, size] of [
    [-0.36, 0.34],
    [-0.27, 0.25],
    [0.33, 0.3],
  ] as const) {
    const spot = { x: at * across, y: y + BALCONY.rail + 0.02, z: edge + 0.02 };
    addClump(prop, PALETTE.leafLight, size, spot, { bunches: 8, flat: 0.8 });
    addBlossom(prop, flowers, size, spot);
  }
  addLantern(prop, PALETTE.paperRed, { x: across * 0.44, y: y - 0.02, z: edge + 0.12 });
}

/** Two windows on every floor of a side wall, and a drainpipe between them. */
function addSideWindows(
  prop: PropBuilder,
  side: -1 | 1,
  width: number,
  depth: number,
  floors: number,
  trim: string,
): void {
  const face = side * (width / 2);
  for (let floor = 0; floor < floors; floor += 1) {
    const y = (floor === 0 ? 0 : SHOP + (floor - 1) * FLOOR) + 0.95;
    if (floor > 0) prop.box(trim, 0.1, 0.14, depth, { x: face, y: y - 1.02 }, 'plaster');
    for (const z of [-depth * 0.14, depth * 0.26]) {
      prop.box(trim, 0.1, 1.3, 1, { x: face, y: y - 0.05, z }, 'plaster');
      prop.box(PALETTE.glass, 0.14, 1.14, 0.82, { x: face, y: y + 0.03, z });
      prop.box(PALETTE.sunlitCream, 0.16, 1.14, 0.05, { x: face, y: y + 0.03, z });
      prop.box(trim, 0.26, 0.08, 1.14, { x: face, y: y - 0.1, z }, 'plaster');
      for (const wing of [-1, 1])
        prop.box(floor % 2 ? '#B5773F' : PALETTE.shutter, 0.12, 1.2, 0.36, {
          x: face,
          y,
          z: z + wing * 0.7,
        });
    }
  }
  const top = SHOP + (floors - 1) * FLOOR;
  prop.cylinder(PALETTE.tinRoof, 0.05, top, { x: face + side * 0.06, z: depth * 0.06, sides: 6 });
}

/** A tiled roof with its ridge along the street. */
function addGable(
  prop: PropBuilder,
  width: number,
  depth: number,
  top: number,
  trim: string,
): void {
  const half = width / 2;
  const roof = createPitchedRoof({
    minX: -half,
    maxX: half,
    halfZ: depth / 2 + 0.55,
    rise: depth * 0.27,
    ridge: [-half, half],
  });
  applyRidgeUv(roof, 'x');
  prop.shape(roof, PALETTE.white, { y: top + 0.06 }, 'roof');
  const ridge = top + 0.06 + depth * 0.27;
  addRidgeTiles(prop, [-half, ridge, 0], [half - 0.02, ridge, 0]);
  for (const side of [-1, 1]) {
    const eave = side * (depth / 2 + 0.55);
    addTileEnds(prop, [-half, top + 0.06, eave], [half, top + 0.06, eave]);
  }
  prop.box(trim, width, 0.14, 0.3, { y: top - 0.04, z: -depth / 2 - 0.1 }, 'plaster');
}

/** A flat roof behind a stepped pediment, with a water tank and the washing up there. */
function addParapet(
  prop: PropBuilder,
  width: number,
  depth: number,
  top: number,
  wall: string,
  trim: string,
): void {
  const front = -depth / 2;
  prop.box(PALETTE.concrete, width - 0.2, 0.05, depth - 0.2, { y: top }, 'plaster');
  prop.box(wall, width, PARAPET, 0.16, { y: top, z: front + 0.08 }, 'plaster');
  prop.box(trim, width + 0.04, 0.08, 0.26, { y: top + PARAPET, z: front + 0.08 }, 'plaster');
  prop.box(wall, width * 0.5, 0.42, 0.16, { y: top + PARAPET, z: front + 0.08 }, 'plaster');
  prop.box(trim, width * 0.56, 0.09, 0.26, { y: top + PARAPET + 0.42, z: front + 0.08 }, 'plaster');
  prop.box(trim, width * 0.22, 0.2, 0.2, { y: top + PARAPET + 0.51, z: front + 0.08 }, 'plaster');
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.06);
    prop.box(wall, 0.12, PARAPET, depth, { x, y: top }, 'plaster');
  }
  prop.shape(new CylinderGeometry(0.42, 0.42, 1.15, 12).rotateZ(Math.PI / 2), PALETTE.steel, {
    x: width * 0.18,
    y: top + 1,
    z: depth * 0.22,
  });
  prop.shape(new BoxGeometry(0.9, 0.62, 0.6), PALETTE.gateCharcoal, {
    x: width * 0.18,
    y: top + 0.31,
    z: depth * 0.22,
  });
}
