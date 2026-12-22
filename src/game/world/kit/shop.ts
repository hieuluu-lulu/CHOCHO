import { PALETTE } from '../../../data/palette';
import type { UvRect } from '../../assets/signAtlas';
import type { Offset, Placer, PropBuilder } from '../WorldBuilder';
import { addAwning, addWindow } from './houses';
import { addBottleCrates, addIceChest, addStool, addTeaTable } from './props';

const HEIGHT = 3.4;
/** How deep the open front reaches into the building. */
const RECESS = 2;
const GOODS = [
  PALETTE.plasticRed,
  PALETTE.warningOrange,
  PALETTE.accentTurquoise,
  PALETTE.limewash,
  PALETTE.plasticBlue,
  PALETTE.wallWhite,
  PALETTE.leafGreen,
];

export interface ShopOptions extends Offset {
  /** Width of the open street front. */
  readonly width: number;
  readonly depth: number;
  readonly signs: { readonly front: UvRect; readonly side: UvRect; readonly price: UvRect };
  /** Decides what is on the shelves. */
  readonly random: () => number;
}

/**
 * Corner grocery (tạp hóa): an open front with a counter, shelves of goods and strings of snacks
 * under a striped awning, and a tea corner on the street. The origin is the middle of the street
 * front, which faces -Z; the wall on local +X faces a side street. Nobody walks in: the whole
 * footprint is solid.
 */
export function addGroceryShop(
  scope: Placer,
  { width, depth, signs, random, ...origin }: ShopOptions,
): void {
  const wall = PALETTE.sunlitCream;
  scope.place(origin, (prop) => {
    prop.solidBox(width, HEIGHT, depth, { z: depth / 2 });

    // Shell: everything but the open front.
    prop.box(wall, width, HEIGHT, depth - RECESS, { z: RECESS + (depth - RECESS) / 2 }, 'plaster');
    for (const side of [-1, 1]) {
      prop.box(
        wall,
        0.3,
        HEIGHT,
        RECESS,
        { x: side * (width / 2 - 0.15), z: RECESS / 2 },
        'plaster',
      );
    }
    prop.box(wall, width, HEIGHT - 2.7, 0.3, { y: 2.7, z: 0.15 }, 'plaster');
    prop.box(PALETTE.concrete, width + 0.08, 0.3, depth + 0.08, { z: depth / 2 }, 'plaster');
    prop.box(
      PALETTE.wallWhite,
      width + 0.14,
      0.12,
      depth + 0.14,
      { y: HEIGHT, z: depth / 2 },
      'plaster',
    );
    prop.box(PALETTE.courtTile, width - 0.6, 0.31, RECESS, { z: RECESS / 2 }, 'tiles');
    prop.box(PALETTE.woodDark, width - 0.6, 2.4, 0.06, { y: 0.31, z: RECESS - 0.04 }, 'wood');

    prop.asTrim((inside) => {
      addShelves(inside, width - 1.1, random);
      addCounter(inside, width);
      addSnackStrings(inside, width, random);
    });

    addAwning(prop, width - 0.2, 0, PALETTE.warningOrange);
    prop.box(PALETTE.gateCharcoal, 5.18, 0.98, 0.08, { y: 3.2, z: -0.1 });
    prop.sign(signs.front, 5, 0.8, { y: 3.29, z: -0.15 });

    // The side street gets a shuttered window and a smaller board.
    addWindow(prop, width / 2, 1.05, depth * 0.62, -Math.PI / 2, PALETTE.shutter);
    prop.box(PALETTE.gateCharcoal, 0.06, 0.67, 2.32, {
      x: width / 2 + 0.04,
      y: 2.45,
      z: depth * 0.3,
    });
    prop.sign(signs.side, 2.2, 0.55, {
      x: width / 2 + 0.08,
      y: 2.51,
      z: depth * 0.3,
      yaw: -Math.PI / 2,
    });

    // Tea corner on the street, close to the front so the alley stays clear.
    addIceChest(prop, { x: width / 2 - 0.9, z: -0.45 });
    addBottleCrates(prop, { x: width / 2 - 1.8, z: -0.4 });
    addTeaTable(prop, { x: -width / 2 + 1.3, z: -0.75, color: PALETTE.plasticBlue });
    addStool(prop, { x: -width / 2 + 0.5, z: -0.7, color: PALETTE.plasticRed });
    addStool(prop, { x: -width / 2 + 2.1, z: -0.65, yaw: 0.6, color: PALETTE.plasticBlue });
    // Price board leaning by the counter.
    prop.solidBox(0.8, 0.95, 0.2, { x: 0.4, z: -0.25 });
    prop.box(PALETTE.woodDark, 0.8, 0.62, 0.05, { x: 0.4, y: 0.3, z: -0.22 }, 'wood');
    prop.box(PALETTE.woodDark, 0.06, 0.3, 0.06, { x: 0.1, z: -0.22 });
    prop.box(PALETTE.woodDark, 0.06, 0.3, 0.06, { x: 0.7, z: -0.22 });
    prop.sign(signs.price, 0.7, 0.5, { x: 0.4, y: 0.36, z: -0.25 });
  });
}

/** Four boards along the back wall, stacked with boxes, tins and packets. */
function addShelves(prop: PropBuilder, length: number, random: () => number): void {
  for (const y of [0.85, 1.35, 1.85, 2.3]) {
    prop.box(PALETTE.wood, length, 0.04, 0.34, { y, z: RECESS - 0.24 }, 'wood');
    for (let x = -length / 2 + 0.1; x < length / 2 - 0.3;) {
      const width = 0.14 + random() * 0.2;
      const height = 0.14 + random() * 0.24;
      const color = GOODS[Math.floor(random() * GOODS.length)] ?? PALETTE.wallWhite;
      prop.box(color, width, height, 0.2, { x: x + width / 2, y: y + 0.04, z: RECESS - 0.24 });
      x += width + 0.03 + random() * 0.08;
    }
  }
}

/** Counter with jars of sweets, leaving a gap at the right for the shopkeeper. */
function addCounter(prop: PropBuilder, width: number): void {
  const length = width - 2.6;
  const x = -width / 2 + 0.5 + length / 2;
  prop.box(PALETTE.woodDark, length, 0.62, 0.56, { x, y: 0.31, z: 0.5 }, 'wood');
  prop.box(PALETTE.wallBlue, length - 0.1, 0.3, 0.48, { x, y: 0.93, z: 0.5 });
  prop.box(PALETTE.woodDark, length, 0.04, 0.56, { x, y: 1.23, z: 0.5 }, 'wood');
  for (let jar = 0; jar < 4; jar += 1) {
    const jarX = x - length / 2 + 0.4 + jar * 0.55;
    prop.cylinder(PALETTE.wallBlue, 0.11, 0.24, { x: jarX, y: 1.27, z: 0.5, sides: 10 });
    prop.cylinder(GOODS[jar] ?? PALETTE.plasticRed, 0.115, 0.05, {
      x: jarX,
      y: 1.51,
      z: 0.5,
      sides: 10,
    });
  }
  // Drinks fridge at the back of the gap.
  prop.box(PALETTE.wallWhite, 0.8, 1.9, 0.7, { x: width / 2 - 0.95, y: 0.31, z: RECESS - 0.5 });
  prop.box(PALETTE.wallBlue, 0.66, 1.5, 0.03, { x: width / 2 - 0.95, y: 0.56, z: RECESS - 0.86 });
  for (let row = 0; row < 3; row += 1) {
    for (let can = 0; can < 4; can += 1) {
      const color = GOODS[(row * 2 + can) % GOODS.length] ?? PALETTE.plasticRed;
      prop.box(color, 0.1, 0.24, 0.03, {
        x: width / 2 - 1.2 + can * 0.17,
        y: 0.7 + row * 0.46,
        z: RECESS - 0.88,
      });
    }
  }
}

/** Strings of snack packets hanging from the lintel. */
function addSnackStrings(prop: PropBuilder, width: number, random: () => number): void {
  const strings = Math.max(Math.round((width - 2.6) / 0.6), 1);
  for (let i = 0; i < strings; i += 1) {
    const x = -width / 2 + 0.8 + i * 0.6;
    prop.box(PALETTE.wallWhite, 0.012, 0.8, 0.012, { x, y: 1.9, z: 0.34 });
    for (let packet = 0; packet < 4; packet += 1) {
      const color = GOODS[Math.floor(random() * GOODS.length)] ?? PALETTE.plasticRed;
      prop.box(color, 0.15, 0.17, 0.03, { x, y: 1.92 + packet * 0.19, z: 0.34 });
    }
  }
}
