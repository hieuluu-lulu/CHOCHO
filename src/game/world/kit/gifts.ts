import { ConeGeometry, CylinderGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { GIFTS, type Gift } from '../../../data/feast';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import type { PropBuilder } from '../WorldBuilder';
import { tube, turned, type Point } from './shapes';
import { lump } from './streetLife';

/** From the ground to the middle of the handle, by which a gift is carried. */
export const GIFT_HANDLE = 0.42;
const WICKER = '#C89B5A';
const WICKER_DARK = '#9C7238';
const WHITE = '#FBF7EA';
/** Where the three baskets stand, and the boxes: the middle of the table is for trading over. */
const SHOWN = [
  [-0.98, -0.14],
  [0.94, -0.12],
  [-0.53, -0.16],
] as const;
const BOXES = [-1.08, -0.79, -0.5, 0.52, 0.81] as const;
const BASKET = { bottom: 0.13, rim: 0.19, height: 0.13, narrow: 0.78 } as const;

/**
 * Giỏ quà: what one brings to a family that keeps the day of its dead. A wicker basket with a
 * high handle and a red bow, full of cakes and sweets, of fruit, or of chrysanthemums. It stands
 * on its origin and its handle runs along X.
 */
export function giftParts(gift: Gift): ColoredPart[] {
  return [...basket(), ...FILLINGS[gift]()];
}

/**
 * The three baskets on a table whose top is at `board`, with boxes of cakes stacked behind them
 * and bánh tét hung up in pairs from a pole at `pole`.
 */
export function layGifts(
  prop: PropBuilder,
  board: number,
  z: number,
  pole: number,
  poleZ: number,
): void {
  GIFTS.forEach((gift, index) => {
    const [dx, dz] = SHOWN[index] ?? [0, 0];
    for (const { geometry, color, x = 0, y = 0, z: along = 0 } of giftParts(gift))
      prop.shape(geometry, color, { x: x + dx, y: y + board, z: along + z + dz });
  });
  const boxes = [PALETTE.paperRed, PALETTE.gold, '#3E7FA8', PALETTE.plasticRed, '#F07FA8'];
  boxes.forEach((color, index) => {
    const at = { x: BOXES[index] ?? 0, y: board, z: z + 0.3 };
    prop.box(color, 0.25, 0.1, 0.18, at);
    prop.box(PALETTE.sunlitCream, 0.05, 0.104, 0.184, at);
    if (index % 2 === 0) {
      const top = boxes[(index + 2) % boxes.length] ?? PALETTE.gold;
      prop.box(top, 0.22, 0.09, 0.16, { ...at, y: board + 0.1, yaw: 0.12 });
    }
  });
  // A jar of sweets.
  prop.cylinder('#CFE6EA', 0.1, 0.2, { x: 1.09, y: board, z: z + 0.3, sides: 10 });
  prop.cylinder(PALETTE.plasticRed, 0.105, 0.04, {
    x: 1.09,
    y: board + 0.2,
    z: z + 0.3,
    sides: 10,
  });
  for (const x of [-1.05, 0.42, 1.05])
    for (const side of [-1, 1]) {
      const [top, foot] = [pole - 0.12, pole - 0.38];
      const aside = x + side * 0.045;
      prop.shape(tube([x, pole, poleZ], [aside, top, poleZ], 0.006, 3), PALETTE.sunlitCream);
      prop.shape(tube([aside, top, poleZ], [aside, foot, poleZ], 0.036, 7), PALETTE.leafGreen);
      for (const share of [0.25, 0.5, 0.75])
        prop.shape(
          new TorusGeometry(0.037, 0.005, 3, 8).rotateX(Math.PI / 2),
          PALETTE.sunlitCream,
          { x: aside, y: top + (foot - top) * share, z: poleZ },
        );
    }
}

const part = (
  geometry: BufferGeometry,
  color: string,
  [x, y, z]: Point = [0, 0, 0],
): ColoredPart => ({
  geometry,
  color,
  x,
  y,
  z,
});

function basket(): ColoredPart[] {
  const { bottom, rim, height, narrow } = BASKET;
  const arch = GIFT_HANDLE - height * 0.7;
  const shell = turned(
    [
      [bottom, 0],
      [rim, height],
      [rim * 0.94, height],
      [bottom * 0.92, 0.02],
      [0, 0.02],
    ],
    14,
  ).scale(1, 1, narrow);
  const hoop = (radius: number, thick: number): BufferGeometry =>
    new TorusGeometry(radius, thick, 5, 16).rotateX(Math.PI / 2).scale(1, 1, narrow);
  return [
    part(shell, WICKER),
    part(hoop(rim * 0.98, 0.016), WICKER_DARK, [0, height, 0]),
    part(hoop((bottom + rim) / 2 + 0.004, 0.008), WICKER_DARK, [0, height * 0.5, 0]),
    // The handle, and the bow that is tied to one side of it.
    part(
      new TorusGeometry(rim * 0.92, 0.013, 5, 14, Math.PI).scale(1, arch / (rim * 0.92), 1),
      WICKER_DARK,
      [0, height * 0.7, 0],
    ),
    ...bow([rim * 0.72, height + arch * 0.52, -0.02]),
  ];
}

function bow([x, y, z]: Point): ColoredPart[] {
  const loops = [-1, 1].map((side) =>
    part(lump(0.045, 0.028, 0.018).rotateZ(side * 0.5), PALETTE.plasticRed, [
      x + side * 0.042,
      y + 0.012,
      z,
    ]),
  );
  const tails = [-1, 1].map((side) =>
    part(tube([x, y, z], [x + side * 0.03, y - 0.1, z - 0.012], 0.01, 4), PALETTE.paperRed),
  );
  return [...loops, ...tails, part(lump(0.018), PALETTE.gold, [x, y, z - 0.012])];
}

/** A sweet in paper: round, with a twist at either end. */
function sweet(at: Point, color: string, turn: number): ColoredPart[] {
  const ends = [-1, 1].map((side) =>
    part(
      new ConeGeometry(0.02, 0.032, 5)
        .rotateZ(side * (Math.PI / 2))
        .translate(side * 0.034, 0, 0)
        .rotateY(turn),
      PALETTE.sunlitCream,
      at,
    ),
  );
  return [part(lump(0.026), color, at), ...ends];
}

const FILLINGS: Readonly<Record<Gift, () => ColoredPart[]>> = {
  /** Bánh kẹo: a red box with a gold lid, a tin of biscuits, a bánh tét in its leaves, sweets. */
  sweets: () => [
    part(
      new CylinderGeometry(0.1, 0.1, 0.15, 4, 1).rotateY(Math.PI / 4 + 0.2),
      PALETTE.paperRed,
      [-0.055, 0.16, 0.02],
    ),
    part(
      new CylinderGeometry(0.106, 0.106, 0.024, 4, 1).rotateY(Math.PI / 4 + 0.2),
      PALETTE.gold,
      [-0.055, 0.243, 0.02],
    ),
    part(new CylinderGeometry(0.062, 0.062, 0.13, 12), '#3E7FA8', [0.085, 0.16, 0.035]),
    part(new CylinderGeometry(0.065, 0.065, 0.02, 12), PALETTE.gold, [0.085, 0.232, 0.035]),
    // Bánh tét, tied with string.
    part(tube([-0.13, 0.155, -0.085], [0.1, 0.165, -0.085], 0.036, 8), PALETTE.leafGreen),
    ...[-0.07, -0.01, 0.05].map((x) =>
      part(new TorusGeometry(0.037, 0.005, 4, 10).rotateY(Math.PI / 2), PALETTE.sunlitCream, [
        x,
        0.161,
        -0.085,
      ]),
    ),
    ...sweet([0.13, 0.16, -0.04], '#F07FA8', 0.7),
    ...sweet([0.03, 0.2, -0.045], PALETTE.warningOrange, 2.1),
    ...sweet([-0.03, 0.195, -0.055], '#7CC36A', 0.2),
    ...sweet([0.125, 0.175, -0.1], PALETTE.gold, 2.6),
  ],
  /** Trái cây: a hand of bananas, oranges, a dragon fruit, a mango and grapes. */
  fruit: () => [
    ...[-0.09, -0.045, 0, 0.045].map((aside, index) =>
      part(
        tube(
          [aside - 0.02, 0.15, 0.09],
          [aside * 1.25 - 0.02, 0.26 - Math.abs(index - 1.5) * 0.012, 0.03],
          0.024,
          6,
          0.015,
        ),
        PALETTE.gold,
      ),
    ),
    part(lump(0.062), PALETTE.warningOrange, [-0.095, 0.165, -0.045]),
    part(lump(0.058), PALETTE.warningOrange, [-0.02, 0.17, -0.085]),
    part(lump(0.056), '#F6A93B', [-0.05, 0.225, -0.035]),
    // Thanh long, with its green scales.
    part(lump(0.066, 0.082, 0.064), '#D9478A', [0.09, 0.195, 0.02]),
    ...[0, 1.3, 2.6, 3.9, 5.2].map((angle, index) =>
      part(
        new ConeGeometry(0.014, 0.05, 4).rotateX(0.5).rotateY(-angle + Math.PI / 2),
        PALETTE.riceGreen,
        [0.09 + Math.cos(angle) * 0.056, 0.2 + (index % 2) * 0.045, 0.02 + Math.sin(angle) * 0.054],
      ),
    ),
    part(lump(0.05, 0.062, 0.046), '#8FBF4A', [0.05, 0.16, 0.095]),
    ...[
      [0.09, 0.17, -0.07],
      [0.125, 0.165, -0.05],
      [0.06, 0.165, -0.1],
      [0.1, 0.16, -0.105],
      [0.135, 0.145, -0.085],
      [0.105, 0.135, -0.13],
      [0.075, 0.195, -0.08],
    ].map((at) => part(lump(0.024), '#7A3F78', at as unknown as Point)),
  ],
  /** Bông cúc: chrysanthemums, yellow and white, over their leaves. */
  flowers: () => [
    part(lump(0.17, 0.085, 0.13), PALETTE.leafGreen, [0, 0.16, 0]),
    ...(
      [
        [0, 0.265, 0, 0],
        [-0.095, 0.235, 0.02, 0],
        [0.095, 0.24, 0.015, 1],
        [-0.05, 0.235, -0.085, 1],
        [0.045, 0.24, -0.085, 0],
        [0.04, 0.235, 0.09, 1],
        [-0.05, 0.24, 0.085, 0],
        [-0.14, 0.195, -0.04, 1],
        [0.14, 0.195, -0.05, 0],
      ] as const
    ).flatMap(([x, y, z, kind]) => blossom([x, y, z], kind === 0 ? '#F9CE45' : WHITE)),
  ],
};

/** A round head of petals with a paler edge below and its darker middle on top. */
function blossom([x, y, z]: Point, color: string): ColoredPart[] {
  return [
    part(lump(0.062, 0.03, 0.062), color === WHITE ? '#E9E2CC' : '#E7B22C', [x, y - 0.012, z]),
    part(lump(0.05, 0.036, 0.05), color, [x, y + 0.006, z]),
    part(lump(0.019, 0.014, 0.019), '#D98E22', [x, y + 0.038, z]),
  ];
}
