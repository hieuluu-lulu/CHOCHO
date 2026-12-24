import { BoxGeometry, ConeGeometry, CylinderGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { lump } from './streetLife';
import { tube, turned } from './shapes';

/** What a shop on the ground floor sells. */
export type ShopGoods =
  | 'noodles'
  | 'coffee'
  | 'bread'
  | 'groceries'
  | 'cloth'
  | 'medicine'
  | 'flowers'
  | 'pottery'
  | 'hats';

const BRIGHT = ['#D8432F', '#F2B632', '#2F9E8F', '#4C82C4', '#E86F9A', '#8FB84A'];
const bright = (index: number): string => BRIGHT[index % BRIGHT.length] ?? PALETTE.gold;

type Fill = (prop: PropBuilder, half: number) => void;

/**
 * Lays out the goods in the open front of a shop: `half` its width to either side, the street at
 * z = 0 and the back wall at z = 1.8.
 */
export function addShopGoods(prop: PropBuilder, goods: ShopGoods, half: number): void {
  FILLS[goods](prop, half);
}

function counter(prop: PropBuilder, x: number, width: number, front: string): void {
  prop.box(front, width, 0.78, 0.5, { x, z: 0.42 });
  prop.box(PALETTE.stone, width + 0.08, 0.05, 0.58, { x, y: 0.78, z: 0.42 });
}

/** Boards along the back wall; `put` lays something on each of them. */
function shelves(
  prop: PropBuilder,
  half: number,
  color: string,
  put: (x: number, y: number, index: number) => void,
): void {
  for (const [row, y] of [0.7, 1.3, 1.9].entries()) {
    prop.box(color, half * 2 - 0.3, 0.05, 0.4, { y, z: 1.55 });
    const count = Math.floor((half * 2 - 0.5) / 0.36);
    for (let index = 0; index < count; index += 1)
      put((index - (count - 1) / 2) * 0.36, y + 0.05, row * 7 + index);
  }
}

const FILLS: Readonly<Record<ShopGoods, Fill>> = {
  /** Phở: the pot, a glass case with noodles hanging in it, and stacks of bowls. */
  noodles(prop, half) {
    counter(prop, 0.3, half * 2 - 0.9, '#C8402F');
    prop.shape(
      turned(
        [
          [0.26, 0.83],
          [0.3, 1.2],
          [0.32, 1.22],
          [0, 1.21],
        ],
        10,
      ),
      PALETTE.steel,
      { x: half - 0.9, z: 0.42 },
    );
    prop.box('#BFD8D8', 0.9, 0.5, 0.4, { x: 0.2, y: 0.83, z: 0.42 });
    for (let strand = 0; strand < 6; strand += 1)
      prop.box('#FBF3DF', 0.07, 0.34, 0.05, { x: -0.12 + strand * 0.13, y: 0.94, z: 0.2 });
    for (const [x, high] of [
      [-0.55, 5],
      [-0.8, 3],
    ] as const)
      for (let bowl = 0; bowl < high; bowl += 1)
        prop.cylinder(bowl % 2 ? PALETTE.wallWhite : '#9FC4D4', 0.07, 0.045, {
          x,
          y: 0.83 + bowl * 0.05,
          z: 0.42,
          topRadius: 0.11,
          sides: 7,
        });
    shelves(prop, half, PALETTE.wood, (x, y, index) => {
      if (index % 3 === 0) prop.cylinder(bright(index), 0.07, 0.24, { x, y, z: 1.55, sides: 6 });
    });
  },
  /** Cà phê: a row of filters on glasses, jars, and a board with what there is. */
  coffee(prop, half) {
    counter(prop, 0, half * 2 - 0.9, '#6C4B3B');
    for (let cup = 0; cup < 5; cup += 1) {
      const x = (cup - 2) * 0.32;
      prop.cylinder('#5B3A26', 0.055, 0.1, { x, y: 0.83, z: 0.34, sides: 7 });
      prop.cylinder(PALETTE.steel, 0.075, 0.07, { x, y: 0.93, z: 0.34, sides: 7 });
    }
    prop.box('#35513F', 1.3, 0.8, 0.05, { y: 1.45, z: 1.74 });
    for (const line of [0, 1, 2])
      prop.box('#EFE7D2', 0.9 - line * 0.16, 0.05, 0.02, {
        x: 0.1,
        y: 2.02 - line * 0.18,
        z: 1.71,
      });
    for (const side of [-1, 1])
      for (const y of [1.0, 1.6]) {
        prop.box(PALETTE.wood, 0.7, 0.05, 0.3, { x: side * (half - 0.62), y, z: 1.6 });
        for (const jar of [-1, 0, 1])
          prop.cylinder(jar ? '#7A4B2C' : '#D9A057', 0.08, 0.2, {
            x: side * (half - 0.62) + jar * 0.2,
            y: y + 0.05,
            z: 1.6,
            sides: 7,
          });
      }
  },
  /** Bánh mì: a glass case full of loaves, and a basket of them on top. */
  bread(prop, half) {
    counter(prop, 0, half * 2 - 0.9, '#F2B632');
    prop.box('#CFE3E0', half * 2 - 1.2, 0.42, 0.42, { y: 0.83, z: 0.42 });
    const loaf = (x: number, y: number, z: number, turn: number): void => {
      prop.shape(lump(0.09, 0.075, 0.19).rotateY(turn), '#D9A057', { x, y, z });
    };
    for (let index = 0; index < 7; index += 1)
      loaf((index - 3) * 0.27, 0.98, 0.2, index % 2 ? 0.3 : -0.25);
    for (let index = 0; index < 9; index += 1)
      loaf((index - 4) * 0.2, 1.34 + (index % 2) * 0.08, 0.44, index);
    shelves(prop, half, PALETTE.wood, (x, y, index) => {
      if (index % 2) prop.shape(lump(0.13, 0.08, 0.1), '#E5B56F', { x, y: y + 0.08, z: 1.5 });
    });
  },
  /** Tạp hóa: shelves to the ceiling, sacks of rice in front, and packets on strings. */
  groceries(prop, half) {
    shelves(prop, half, PALETTE.wood, (x, y, index) => {
      if (index % 4 === 3) prop.cylinder(bright(index), 0.09, 0.26, { x, y, z: 1.55, sides: 7 });
      else prop.box(bright(index * 5 + 1), 0.26, 0.2 + (index % 3) * 0.07, 0.24, { x, y, z: 1.55 });
    });
    for (const side of [-1, 1])
      for (const row of [0, 1]) {
        const at = { x: side * (half - 0.5 - row * 0.52), y: 0.2, z: 0.4 + row * 0.1 };
        prop.shape(lump(0.25, 0.26, 0.22), '#E9DDBF', at);
        prop.cylinder(row ? '#F8F3E4' : '#C98B43', 0.17, 0.05, { ...at, y: 0.42, sides: 8 });
      }
    for (let string = 0; string < 5; string += 1) {
      const x = (string - 2) * 0.55;
      for (let packet = 0; packet < 3; packet += 1)
        prop.box(bright(string + packet * 2), 0.17, 0.17, 0.05, {
          x,
          y: 2.24 - packet * 0.21,
          z: 0.12,
        });
    }
  },
  /** Vải lụa: rolls of cloth, stacked and standing. */
  cloth(prop, half) {
    for (const [row, y] of [0.7, 1.3, 1.9].entries()) {
      prop.box(PALETTE.woodDark, half * 2 - 0.3, 0.05, 0.42, { y, z: 1.55 });
      const count = Math.floor((half * 2 - 0.5) / 0.24);
      for (let roll = 0; roll < count; roll += 1)
        prop.shape(
          new CylinderGeometry(0.1, 0.1, 0.44, 7).rotateX(Math.PI / 2),
          bright(row * 3 + roll * 5),
          { x: (roll - (count - 1) / 2) * 0.24, y: y + 0.15, z: 1.52 },
        );
    }
    counter(prop, 0, half * 2 - 1.1, PALETTE.wood);
    for (const [index, x] of [-0.8, -0.25, 0.3, 0.85].entries())
      prop.shape(
        new BoxGeometry(0.42, 0.1, 0.4).rotateZ(index % 2 ? 0.05 : -0.04),
        bright(index * 2 + 1),
        { x, y: 0.89, z: 0.4 },
      );
    // Lengths of silk that hang out for whoever goes by.
    for (const side of [-1, 1])
      for (const step of [0, 1])
        prop.box(bright(step * 3 + (side > 0 ? 4 : 0)), 0.34, 1.3, 0.03, {
          x: side * (half - 0.32 - step * 0.38),
          y: 1.02,
          z: 0.1 + step * 0.05,
        });
  },
  /** Hiệu thuốc: white shelves with small boxes, a green cross, and drawers of herbs. */
  medicine(prop, half) {
    shelves(prop, half, PALETTE.wallWhite, (x, y, index) => {
      const color = ['#F7F1E3', '#8CC7A1', '#E9A0A0', '#9DC1DC'][index % 4] ?? '#F7F1E3';
      prop.box(color, 0.24, 0.14 + (index % 3) * 0.06, 0.2, { x, y, z: 1.55 });
    });
    counter(prop, 0, half * 2 - 0.9, '#EDF3EC');
    prop.box('#2F9E63', 0.36, 0.12, 0.03, { y: 0.34, z: 0.15 });
    prop.box('#2F9E63', 0.12, 0.36, 0.03, { y: 0.22, z: 0.15 });
  },
  /** Hoa tươi: buckets full of flowers, in steps. */
  flowers(prop, half) {
    for (const [row, y] of [0, 0.32, 0.64].entries()) {
      if (y > 0) prop.box(PALETTE.wood, half * 2 - 0.5, y, 0.5, { z: 0.35 + row * 0.5 });
      const count = Math.floor((half * 2 - 0.6) / 0.46);
      for (let index = 0; index < count; index += 1) {
        const x = (index - (count - 1) / 2) * 0.46;
        const z = 0.35 + row * 0.5;
        prop.cylinder(index % 2 ? PALETTE.steel : PALETTE.plasticBlue, 0.1, 0.22, {
          x,
          y,
          z,
          topRadius: 0.14,
          sides: 7,
        });
        const color = ['#EF6F92', '#F6D55C', '#FFFFFF', '#E0453A', '#B889D6'][
          (index + row * 2) % 5
        ];
        prop.shape(lump(0.19, 0.12, 0.17), PALETTE.leafGreen, { x, y: y + 0.27, z });
        for (const [dx, dz] of [
          [0, 0.02],
          [0.1, -0.07],
          [-0.1, -0.05],
          [0.03, -0.12],
        ] as const)
          prop.shape(lump(0.07), color ?? '#EF6F92', {
            x: x + dx,
            y: y + 0.38 - Math.abs(dx) * 0.4,
            z: z + dz,
          });
      }
    }
  },
  /** Gốm sứ: jars and pots of every size, the big ones in front. */
  pottery(prop, half) {
    const pot = (x: number, y: number, z: number, size: number, color: string): void => {
      prop.shape(
        turned(
          [
            [0.5 * size, 0],
            [size, 0.9 * size],
            [0.62 * size, 1.7 * size],
            [0.74 * size, 1.85 * size],
            [0, 1.7 * size],
          ],
          9,
        ),
        color,
        { x, y, z },
      );
    };
    const glazes = [PALETTE.clayJar, '#3F6F9A', '#E9E4D4', '#4F8A6B', PALETTE.pot];
    shelves(prop, half, PALETTE.wood, (x, y, index) => {
      pot(x, y, 1.55, 0.1 + (index % 3) * 0.03, glazes[index % 5] ?? PALETTE.pot);
    });
    const count = Math.floor((half * 2 - 0.4) / 0.6);
    for (let index = 0; index < count; index += 1)
      pot(
        (index - (count - 1) / 2) * 0.6,
        0,
        0.34 + (index % 2) * 0.42,
        0.22 + (index % 3) * 0.04,
        glazes[(index * 2) % 5] ?? PALETTE.pot,
      );
  },
  /** Nón lá: leaf hats in stacks and along the wall. */
  hats(prop, half) {
    const hat = (x: number, y: number, z: number, tilt = 0): void => {
      prop.shape(new ConeGeometry(0.27, 0.2, 9).rotateX(tilt), '#F2D9A6', { x, y, z });
    };
    for (const [row, y] of [1.1, 1.6, 2.1].entries()) {
      const count = Math.floor((half * 2 - 0.4) / 0.6);
      for (let index = 0; index < count; index += 1)
        hat((index - (count - 1) / 2) * 0.6 + (row % 2) * 0.12, y, 1.68, -Math.PI / 2 + 0.2);
    }
    counter(prop, 0, half * 2 - 1, PALETTE.bambooOld);
    for (const [index, high] of [4, 7, 5, 3].entries())
      for (let layer = 0; layer < high; layer += 1)
        hat((index - 1.5) * 0.6, 0.93 + layer * 0.055, 0.42);
    for (const x of [-half + 0.3, half - 0.3])
      prop.shape(tube([x, 0, 0.2], [x, 1.7, 0.2], 0.025, 5), PALETTE.bambooOld);
  },
};
