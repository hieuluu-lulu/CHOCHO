import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addCulm, addTie, addValance, byHand, woven } from './bambooWork';
import { basket } from './basketWork';
import type { RoofPlan } from './countryParts';
import { addLettering } from './lettering';
import { tube, turned } from './shapes';
import { addThatch } from './thatch';
import { addHips } from './thatchHips';

/** A hut of bài chòi: how high its floor lies, and how wide and how deep that is. */
export const HUT = { floor: 1.25, wide: 1.9, deep: 1.9 } as const;

/** Its roof begins this high: whoever stands on the floor has room under it. */
const EAVE = 2.95;
const [HALF_X, HALF_Z] = [HUT.wide / 2, HUT.deep / 2];
const POST = 0.055;
/** The posts stand this far in from the edge of the floor. */
const INSET = 0.07;
const RAIL = 0.44;
/** The foot of the ladder stands so far before the floor. */
const LADDER = { out: 0.42, half: 0.27, rungs: 4 } as const;

/**
 * Where things are in a hut, from the middle of it on the ground, with its front towards -Z: for
 * somebody who sits in it and looks out, +X is to the right.
 */
export const HUT_DETAIL = {
  /** The clapper hangs at chest height before the right hand, lengthways along X; so long, so thick. */
  mo: { x: 0.44, y: HUT.floor + 0.6, z: -0.62, long: 0.34, radius: 0.062 },
  /** The upper edge of the rack: here the middle card stands in it, and `gap` beside it the others. */
  cards: { x: -0.4, y: HUT.floor + 0.2, z: -0.6, gap: 0.2 },
  /**
   * The post at the corner by the lane, and how high up it the ends of up to three flags go in. They
   * lean `lean` from upright towards the front.
   */
  flagPost: {
    ...{ x: 1, z: -1 },
    heights: [HUT.floor + 0.72, HUT.floor + 1.02, HUT.floor + 1.32],
    lean: 0.62,
  },
} as const;

/** Where a lantern hangs under the eave, at the corner away from the flags. */
export const HUT_HOOK = { x: -0.84, y: EAVE - 0.02, z: -1.2 } as const;

/** And a lamp, from the rafters in the corner behind whoever sits there. */
export const HUT_LAMP = { x: -0.52, y: HUT.floor + 1.55, z: 0.3 } as const;

const GOLD = '#F2B632';
/** Cloth for the edge of the roof: no two huts beside each other have the same. */
const CLOTHS: readonly (readonly [string, string])[] = [
  [PALETTE.plasticRed, GOLD],
  ['#3E6FB5', '#F1E3C2'],
  [PALETTE.leafGreen, GOLD],
  ['#D9548A', '#F1E3C2'],
  ['#7B4EA3', GOLD],
  [PALETTE.warningOrange, '#2F8F86'],
];

export interface FairHutOptions extends Offset {
  /** Which one it is, from 1: it is painted on a tray beside the ladder. */
  readonly number: number;
}

/**
 * Chòi: one of the huts from which bài chòi is played. Four culms, a floor of split bamboo that one
 * climbs up to by a ladder, a mat of woven bamboo at the back, low rails and a roof of thatch. Every
 * one of them was put up by somebody else, and leans in its own way. It faces -Z. Nobody walks in:
 * who plays is seated by the game.
 */
export function addFairHut(world: WorldBuilder, { number, ...origin }: FairHutOptions): void {
  const random = createRandom(4100 + number * 17);
  const spread = (by: number): number => (random() - 0.5) * 2 * by;
  const own = { lean: [spread(0.022), spread(0.018)], tone: 0.94 + random() * 0.14 } as const;
  const cloth = CLOTHS[(number * 5 + 1) % CLOTHS.length] ?? [PALETTE.plasticRed, GOLD];
  world.place(origin, (prop) => {
    // With whatever sticks out at the corners of it.
    const [wide, deep] = [HUT.wide + 0.06, HUT.deep + 0.06];
    prop.solidBox(wide, HUT.floor, deep);
    prop.hollowBox(wide, EAVE - HUT.floor, deep, { y: HUT.floor });
    const at = { z: -HALF_Z - LADDER.out / 2 };
    prop.solidBox(LADDER.half * 2 + 0.1, HUT.floor, LADDER.out + 0.06, at);
    prop.barrierBox(LADDER.half * 2 + 0.1, 1.2, LADDER.out + 0.06, { ...at, y: HUT.floor });
    byHand(prop, own, (hut) => {
      addFrame(hut, random);
      addFloor(hut, random);
      addSides(hut, random);
      addLadder(hut);
      const plan: RoofPlan = {
        minX: -HALF_X - 0.4 - random() * 0.06,
        maxX: HALF_X + 0.4 + random() * 0.06,
        halfZ: HALF_Z + 0.42 + random() * 0.08,
        rise: 0.92 + random() * 0.24,
        ridge: [-0.42 - random() * 0.35, 0.42 + random() * 0.35],
      };
      const thatch = { hang: 0.17 + random() * 0.1, hollow: true };
      const top = addThatch(hut, plan, { y: EAVE }, thatch);
      addHips(hut, plan, EAVE, 0.8);
      prop.solidBox(plan.maxX - plan.minX, top, plan.halfZ * 2, { y: EAVE });
      for (const side of [-1, 1])
        addValance(hut, {
          ...{ width: HALF_X * 2 + 0.1, height: 0.24, tongues: 7, colors: cloth },
          ...{ y: EAVE + 0.06, z: side * (HALF_Z + 0.02) },
        });
    });
    addClapper(prop);
    addRack(prop);
    addFlagPost(prop);
    addNumber(prop, number);
    addBelow(prop, number);
  });
}

/** The posts, what ties them together, and the braces that keep them from swaying. */
function addFrame(prop: PropBuilder, random: () => number): void {
  const [x, z] = [HALF_X - INSET, HALF_Z - INSET];
  const { floor } = HUT;
  for (const [sideX, sideZ] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const top = EAVE + 0.14 + random() * 0.12;
    addCulm(prop, [sideX * x, -0.25, sideZ * z], [sideX * x, top, sideZ * z], POST, undefined, 7);
    addTie(prop, [sideX * x, floor - 0.12, sideZ * z], POST * 1.3, 'y');
    addTie(prop, [sideX * x, EAVE, sideZ * z], POST * 1.3, 'y');
  }
  for (const side of [-1, 1]) {
    const reach = 0.12 + random() * 0.06;
    for (const y of [floor - 0.13, EAVE + 0.01])
      addCulm(prop, [-x - reach, y, side * z], [x + reach, y, side * z], 0.042);
    addCulm(prop, [side * x, EAVE + 0.06, -z - reach], [side * x, EAVE + 0.06, z + reach], 0.036);
    // Crosswise between the stilts, at both sides.
    const low = 0.16 + random() * 0.1;
    addCulm(prop, [side * x, low, -z], [side * x, floor - 0.2, z], 0.026, PALETTE.bamboo, 5);
    addCulm(prop, [side * x, low, z], [side * x, floor - 0.2, -z], 0.026, PALETTE.bambooOld, 5);
  }
  addCulm(prop, [-x, 0.2, z], [x, floor - 0.2, z], 0.026, PALETTE.bamboo, 5);
  addCulm(prop, [x, 0.26, z], [-x, floor - 0.2, z], 0.026, PALETTE.bambooOld, 5);
}

/** Split bamboo with the round side up, no two pieces of a length, and a rush mat to sit on. */
function addFloor(prop: PropBuilder, random: () => number): void {
  const pieces = 13;
  const y = HUT.floor - 0.045;
  for (const x of [-0.5, 0.5])
    addCulm(prop, [x, y - 0.07, -HALF_Z], [x, y - 0.07, HALF_Z], 0.036, undefined, 5);
  for (let piece = 0; piece < pieces; piece += 1) {
    const z = -HALF_Z + ((piece + 0.5) / pieces) * HUT.deep;
    const [left, right] = [random() * 0.07, random() * 0.07];
    const slat = tube([-HALF_X - left, y, z], [HALF_X + right, y, z], 0.062, 5);
    prop.shape(slat, piece % 4 === 2 ? PALETTE.bamboo : PALETTE.bambooOld);
  }
  const mat = { x: spreadOf(random, 0.05), y: HUT.floor + 0.006, z: 0.14, yaw: 0.04 };
  prop.box('#C9A25C', 1.42, 0.016, 1.16, mat);
  prop.box(PALETTE.paperRed, 1.28, 0.02, 0.07, { ...mat, z: mat.z - 0.46 });
  prop.box(PALETTE.paperRed, 1.28, 0.02, 0.07, { ...mat, z: mat.z + 0.46 });
}

const spreadOf = (random: () => number, by: number): number => (random() - 0.5) * 2 * by;

/** Low rails on three sides, and a woven mat behind whoever sits there. */
function addSides(prop: PropBuilder, random: () => number): void {
  const [x, z] = [HALF_X - INSET, HALF_Z - INSET];
  const { floor } = HUT;
  for (const side of [-1, 1]) {
    for (const up of [RAIL, RAIL * 0.5])
      addCulm(
        prop,
        [side * x, floor + up, -z],
        [side * x, floor + up, z],
        up === RAIL ? 0.032 : 0.02,
        up === RAIL ? undefined : PALETTE.bamboo,
        5,
      );
    for (let bar = 1; bar < 6; bar += 1) {
      const at = -z + ((bar + spreadOf(random, 0.12)) / 6) * z * 2;
      prop.shape(
        tube([side * x, floor, at], [side * x, floor + RAIL + 0.04, at], 0.014, 4),
        PALETTE.bambooOld,
      );
    }
  }
  const high = 0.8 + random() * 0.22;
  prop.shape(woven(x * 2 - 0.04, high), PALETTE.strawShade, { y: floor, z: z + 0.01 });
  addCulm(prop, [-x, floor + high, z], [x, floor + high, z], 0.03, undefined, 5);
}

/** Two poles and four rungs, a little askew. */
function addLadder(prop: PropBuilder): void {
  const { out, half, rungs } = LADDER;
  const [foot, head] = [-HALF_Z - out, -HALF_Z - 0.03];
  const tall = HUT.floor + 0.3;
  const reach = ((head - foot) / HUT.floor) * tall;
  for (const side of [-1, 1])
    addCulm(prop, [side * half, 0, foot], [side * half * 0.92, tall, foot + reach], 0.034);
  for (let rung = 1; rung <= rungs; rung += 1) {
    const y = (rung / (rungs + 0.6)) * HUT.floor;
    const z = foot + ((head - foot) * y) / HUT.floor;
    const askew = rung % 2 ? 0.02 : -0.015;
    addCulm(prop, [-half - 0.07, y - askew, z], [half + 0.07, y + askew, z], 0.026, undefined, 5);
  }
}

/** Mõ tre: a piece of bamboo with a slit, that calls out when it is struck. */
function addClapper(prop: PropBuilder): void {
  const { x, y, z, long, radius } = HUT_DETAIL.mo;
  const half = long / 2;
  const body = turned(
    [
      [0, -half],
      [radius * 0.9, -half],
      [radius, -half + 0.02],
      [radius * 0.94, 0],
      [radius, half - 0.02],
      [radius * 0.9, half],
      [0, half],
    ],
    9,
  ).rotateZ(Math.PI / 2);
  prop.shape(body, '#B9813F', { x, y, z });
  for (const face of [-1, 1])
    prop.box('#3A2614', long * 0.62, 0.022, 0.012, {
      x,
      y: y - 0.011,
      z: z + face * radius * 0.97,
    });
  // From a stick between the posts, which the thatch hides.
  for (const side of [-1, 1])
    prop.shape(
      tube([x + side * half * 0.72, y + radius * 0.8, z], [x, EAVE + 0.05, z], 0.007, 3),
      PALETTE.woodDark,
    );
  addCulm(prop, [-HALF_X, EAVE + 0.06, z], [HALF_X, EAVE + 0.06, z], 0.026, undefined, 5);
}

/** Half a culm on two feet, with a cut along its top in which three cards stand. */
function addRack(prop: PropBuilder): void {
  const { x, y, z, gap } = HUT_DETAIL.cards;
  const half = gap + 0.13;
  addCulm(prop, [x - half, y - 0.034, z], [x + half, y - 0.034, z], 0.038, '#C99A55');
  prop.box('#4A3018', half * 1.8, 0.006, 0.014, { x, y: y - 0.004, z });
  for (const side of [-1, 1])
    for (const foot of [-0.07, 0.07]) {
      const over = x + side * (half - 0.06);
      const leg = tube([over, HUT.floor, z + foot], [over, y - 0.03, z], 0.014, 4);
      prop.shape(leg, PALETTE.bambooOld);
    }
}

/** A thin culm at the corner, with three short sleeves for flags. */
function addFlagPost(prop: PropBuilder): void {
  const { x, z, heights, lean } = HUT_DETAIL.flagPost;
  const top = (heights.at(-1) ?? 0) + 0.12;
  addCulm(prop, [x, HUT.floor - 0.42, z], [x, top, z], 0.03, PALETTE.bamboo);
  for (const y of [HUT.floor - 0.12, HUT.floor + 0.42])
    addTie(prop, [x - 0.03, y, z + 0.03], 0.075, 'y');
  for (const y of heights)
    prop.shape(
      tube(
        [x, y - 0.07 * Math.cos(lean), z + 0.02],
        [x, y + 0.04 * Math.cos(lean), z - 0.11 * Math.sin(lean)],
        0.02,
        6,
      ),
      '#B9813F',
    );
}

/** The number of the hut on a flat tray, which hangs beside the ladder. */
function addNumber(prop: PropBuilder, number: number): void {
  const at = { x: -0.64, y: HUT.floor - 0.4, z: -HALF_Z - 0.03 };
  const tray = turned(
    [
      [0, 0.02],
      [0.2, 0.02],
      [0.235, 0.045],
      [0.255, 0.03],
      [0.235, 0],
      [0, 0],
    ],
    16,
  ).rotateX(-Math.PI / 2);
  prop.shape(tray, '#D9B56C', at);
  addLettering(prop, String(number), {
    ...{ x: at.x, y: at.y - 0.12, z: at.z - 0.02 },
    ...{ height: 0.24, color: PALETTE.paperRed, depth: 0.014 },
  });
}

/** What has been put away under the floor: a jar, a basket turned over, or straw that was left. */
function addBelow(prop: PropBuilder, number: number): void {
  const at = { x: number % 2 ? 0.4 : -0.35, z: 0.3, yaw: number };
  if (number % 4 === 1)
    prop.shape(
      turned(
        [
          [0.13, 0],
          [0.24, 0.16],
          [0.25, 0.3],
          [0.15, 0.44],
          [0.17, 0.49],
          [0, 0.47],
        ],
        11,
      ),
      PALETTE.clayJar,
      at,
    );
  else if (number % 4 === 2)
    prop.shape(basket(0.34, 0.26, 12).rotateX(Math.PI), PALETTE.straw, { ...at, y: 0.26 });
  else if (number % 4 === 3)
    for (let stick = 0; stick < 7; stick += 1) {
      const [y, z] = [
        0.05 + (stick > 3 ? 0.08 : 0),
        at.z + (stick % 4) * 0.1 - (stick > 3 ? 0.05 : 0.15),
      ];
      prop.shape(
        tube([-0.6 + (stick % 3) * 0.05, y, z], [0.5, y, z + 0.04], 0.045, 5),
        PALETTE.bark,
      );
    }
}
