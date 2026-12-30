import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addCulm, addTie, addValance, byHand } from './bambooWork';
import { Facets } from './facets';
import { addLettering } from './lettering';
import { tube, turned, type Point } from './shapes';
import { addThatch } from './thatch';
import { addHips } from './thatchHips';
import { seedAt } from './variation';

/** Room that the gate takes on either side of its opening. */
export const FAIR_GATE_POST = 0.36;
const [BEAM, EAVE] = [3.1, 3.72];
/** A lantern hangs so far out at either side, from the ends of the lower beam. */
export const FAIR_GATE_HOOK = { x: 1.94, y: BEAM - 0.04 } as const;
const RED = '#C9202A';
const GOLD = '#FFD04A';
const FENCE = 0.72;

/**
 * Cổng tre: the gate of the ground where the fair is held. Three culms at either side carry a small
 * roof of thatch and a board; it is as high as somebody with a lantern on a stick. Read from -Z,
 * its opening is `width` wide.
 */
export function addFairGate(
  world: WorldBuilder,
  { width, text, ...origin }: Offset & { readonly width: number; readonly text: string },
): void {
  world.place(origin, (prop) => {
    const middle = width / 2 + FAIR_GATE_POST / 2;
    for (const side of [-1, 1]) prop.solidCylinder(0.17, EAVE, { x: side * middle });
    byHand(prop, { lean: [-0.008, 0.004] }, (gate) => {
      for (const side of [-1, 1]) addPosts(gate, side * middle, side);
      const reach = middle + 0.42;
      for (const y of [BEAM, EAVE - 0.06])
        addCulm(gate, [-reach, y, 0], [reach, y, 0], 0.06, undefined, 7);
      // Crosswise between the two beams.
      const crosses = 7;
      for (let cross = 0; cross < crosses; cross += 1) {
        const [from, to] = [cross, cross + 1].map((at) => (at / crosses - 0.5) * middle * 2) as [
          number,
          number,
        ];
        for (const [low, high] of [
          [from, to],
          [to, from],
        ] as const)
          addCulm(gate, [low, BEAM, 0], [high, EAVE - 0.08, 0], 0.02, PALETTE.bamboo, 4);
      }
      const plan = {
        ...{ minX: -reach - 0.12, maxX: reach + 0.12, halfZ: 0.62, rise: 0.56 },
        ridge: [-reach + 0.24, reach - 0.24] as const,
      };
      const top = addThatch(gate, plan, { y: EAVE }, { hang: 0.18, hollow: true });
      addHips(gate, plan, EAVE, 0.7);
      gate.solidBox(plan.maxX * 2, top + EAVE - BEAM, 0.5, { y: BEAM });
      addValance(gate, {
        ...{ width: middle * 2 - 0.3, height: 0.26, tongues: 12, colors: [GOLD, '#2F8F86'] },
        ...{ y: BEAM - 0.02, z: 0.02 },
      });
    });
    addBoard(prop, text);
  });
}

/** Three culms that stand close together, tied in three places, with a small flag at their top. */
function addPosts(prop: PropBuilder, x: number, side: number): void {
  for (const [dx, dz, high] of [
    [-0.075, 0.05, EAVE + 0.1],
    [0.075, 0.05, EAVE + 0.04],
    [0, -0.075, EAVE - 0.02],
  ] as const)
    addCulm(prop, [x + dx * 1.3, -0.25, dz * 1.3], [x + dx * 0.8, high, dz * 0.8], 0.062);
  for (const y of [0.42, 1.55, 2.7]) addTie(prop, [x, y, 0], 0.142, 'y');
  // Cloth wound round it, as on every feast.
  prop.shape(tube([x, 1.62, 0], [x, 2.12, 0], 0.152, 8), RED);
  prop.shape(tube([x, 1.8, 0], [x, 1.94, 0], 0.158, 8), GOLD);
  addPennant(prop, [x + side * 0.24, EAVE - 0.6, 0], 1.5, side);
}

/** A thin culm that sticks up beside the gate, with the square flag of a village fair on it. */
function addPennant(prop: PropBuilder, [x, y, z]: Point, tall: number, side: number): void {
  const [tipX, tipY] = [x + side * 0.42, y + tall];
  addCulm(prop, [x - side * 0.16, y, z], [tipX, tipY, z], 0.024, undefined, 5);
  addSmallFlag(prop, { x: tipX, y: tipY - 0.03, z }, 0.52, side);
}

/** From the fringe inwards: the five colours of the flag of a village fair. */
const FLAG = [PALETTE.plasticRed, '#F2B632', PALETTE.leafGreen, '#3E6FB5', '#F1E3C2'] as const;

/** Cờ hội, a small one: it flies from its upper corner at `at` towards `side` along X. */
export function addSmallFlag(
  prop: PropBuilder,
  at: { readonly x: number; readonly y: number; readonly z: number },
  size: number,
  side: number,
): void {
  FLAG.forEach((color, index) => {
    const own = size * (1 - index * 0.19);
    prop.box(color, own, own, 0.01 + index * 0.006, {
      ...{ x: at.x + (side * size) / 2, y: at.y - size / 2 - own / 2, z: at.z },
    });
  });
  const teeth = 6;
  const fringe = new Facets();
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const [from, to] = [tooth / teeth, (tooth + 1) / teeth];
    const middle = (from + to) / 2;
    for (const behind of [-1, 1]) {
      fringe.triangle([from, -1, 0], [to, -1, 0], [middle, -1.17, 0], [middle, -1, behind]);
      fringe.triangle([1, -from, 0], [1, -to, 0], [1.17, -middle, 0], [1, -middle, behind]);
    }
  }
  prop.shape(fringe.build().scale(side * size, size, 1), PALETTE.plasticRed, at);
}

/** A painted board on two strings, in front of the lattice. */
function addBoard(prop: PropBuilder, text: string): void {
  const [wide, tall] = [Math.min(2.3, text.length * 0.3 + 0.36), 0.52];
  const at = { y: BEAM + 0.05, z: -0.13 };
  prop.box(RED, wide, tall, 0.05, at);
  for (const y of [at.y - 0.03, at.y + tall - 0.02])
    prop.box(GOLD, wide + 0.1, 0.05, 0.075, { ...at, y });
  for (const side of [-1, 1])
    prop.box(GOLD, 0.05, tall, 0.075, { ...at, x: side * (wide / 2 + 0.025) });
  addLettering(prop, text, {
    ...{ x: 0, y: at.y + 0.09, z: at.z - 0.025 },
    ...{ height: 0.29, color: GOLD, depth: 0.03 },
  });
}

/**
 * Rào mắt cáo: a low fence of split bamboo set crosswise, from the origin so many meters along X.
 * One can jump it.
 */
export function addLatticeFence(
  world: WorldBuilder,
  { length, ...origin }: Offset & { readonly length: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, length));
  world.place(origin, (prop) => {
    prop.solidBox(length, FENCE, 0.12, { x: length / 2 });
    const posts = Math.max(Math.round(length / 1.15), 1);
    for (let post = 0; post <= posts; post += 1) {
      const x = (post / posts) * length;
      const top = FENCE + 0.04 + random() * 0.1;
      addCulm(prop, [x, -0.2, 0], [x + (random() - 0.5) * 0.05, top, 0], 0.036, undefined, 5);
    }
    for (const y of [FENCE * 0.24, FENCE * 0.86])
      addCulm(
        prop,
        [-0.05, y, 0],
        [length + 0.05, y + (random() - 0.5) * 0.04, 0],
        0.024,
        undefined,
        5,
      );
    const step = 0.24;
    const count = Math.floor(length / step);
    for (let strip = 0; strip < count; strip += 1) {
      const x = ((strip + 0.5) / count) * length;
      for (const [slope, z] of [
        [0.16, 0.022],
        [-0.16, -0.022],
      ] as const) {
        const [low, high] = [x - slope, x + slope].map((at) =>
          Math.min(Math.max(at, 0), length),
        ) as [number, number];
        prop.shape(
          tube([low, 0.02, z], [high, FENCE + random() * 0.05, z], 0.014, 4),
          strip % 3 === 1 ? PALETTE.bamboo : PALETTE.bambooOld,
        );
      }
    }
  });
}

export const FAIR_NOTICE_WIDTH = 1.24;

/**
 * The board by the way in that says when the next fair is: a sheet of paper with a full moon and a
 * lantern painted on it, on two culms under a little roof of straw. It faces -Z.
 */
export function addFairNotice(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const [half, top] = [FAIR_NOTICE_WIDTH / 2 - 0.08, 2.05];
    prop.solidBox(FAIR_NOTICE_WIDTH, 2.6, 0.24);
    // Its roof is within reach of whoever jumps before it.
    prop.solidBox(1.86, 0.84, 0.8, { y: 1.92 });
    byHand(prop, { lean: [0.012, 0] }, (board) => {
      for (const side of [-1, 1])
        addCulm(board, [side * half, -0.25, 0], [side * half, top + 0.16, 0], 0.045, undefined, 7);
      board.box(PALETTE.wood, half * 2 + 0.02, 0.92, 0.05, { y: 0.98 }, 'wood');
      for (const y of [0.95, 1.89])
        addCulm(board, [-half - 0.1, y, 0], [half + 0.1, y, 0], 0.03, undefined, 5);
      const plan = {
        minX: -0.74,
        maxX: 0.74,
        halfZ: 0.34,
        rise: 0.32,
        ridge: [-0.74, 0.74] as const,
      };
      addThatch(board, plan, { y: top }, { hang: 0.1, large: 0.5 });
    });
    const z = -0.03;
    prop.box('#F6EBCF', 0.8, 0.76, 0.012, { x: 0.012, y: 1.06, z });
    for (const [x, y] of [
      [-0.35, 1.78],
      [0.37, 1.78],
    ] as const)
      prop.box(PALETTE.paperRed, 0.04, 0.04, 0.03, { x, y, z });
    addLettering(prop, 'ĐÊM HỘI', {
      ...{ x: 0.012, y: 1.58, z: z - 0.006, height: 0.11, color: RED, depth: 0.008 },
    });
    const disc = (radius: number, color: string, x: number, y: number, out: number): void => {
      prop.shape(
        turned(
          [
            [0, 0],
            [radius, 0],
            [radius, 0.006],
            [0, 0.006],
          ],
          16,
        ).rotateX(-Math.PI / 2),
        color,
        { x, y, z: z - out },
      );
    };
    disc(0.15, '#F2B632', 0.2, 1.32, 0.006);
    disc(0.075, RED, -0.2, 1.36, 0.006);
    prop.box(GOLD, 0.07, 0.02, 0.006, { x: -0.2, y: 1.43, z: z - 0.01 });
    prop.box(GOLD, 0.02, 0.11, 0.006, { x: -0.2, y: 1.17, z: z - 0.01 });
    // What else is written there is too small to be made out from the road.
    for (const [y, wide] of [
      [1.14, 0.26],
      [1.1, 0.3],
    ] as const)
      prop.box('#6B4A33', wide, 0.014, 0.006, { x: 0.18, y, z: z - 0.008 });
  });
}
