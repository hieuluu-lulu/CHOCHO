import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addCulm, addTie, addValance, byHand, woven } from './bambooWork';
import type { RoofPlan } from './countryParts';
import { sheet } from './drapes';
import { addLettering } from './lettering';
import { tube, turned } from './shapes';
import { addThatch } from './thatch';
import { addHips } from './thatchHips';

/** Chòi cái: how high its floor lies, and how wide and how deep that is. */
export const BAND_HUT = { floor: 0.9, wide: 3.2, deep: 2.2 } as const;

const [HALF_X, HALF_Z] = [BAND_HUT.wide / 2, BAND_HUT.deep / 2];
const EAVE = 2.95;
/** Where lanterns hang under its eave, at both corners. */
export const BAND_HOOKS = [-1.78, 1.78].map((x) => ({ x, y: EAVE - 0.02, z: -1.3 }));
/** And lamps from its rafters, at either side of the band. */
export const BAND_LAMPS = [-1.12, 1.12].map((x) => ({ x, y: EAVE - 0.62, z: 0.55 }));
const INSET = 0.08;
const RAIL = 0.5;
const RED = '#C9202A';
const GOLD = '#FFD04A';
/** Its ladder is as broad as three rungs for two people at a time. */
const STAIR = { out: 0.42, half: 0.62 } as const;

/**
 * Chòi cái: the big hut at the end of the ground, in which the drum, the fiddle and the oboe sit
 * while anh Hiệu sings before it. Lower and wider than the others, with a red cloth behind the band
 * and a board under its eave. One can jump up onto it.
 */
export function addBandHut(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(BAND_HUT.wide + 0.04, BAND_HUT.floor, BAND_HUT.deep + 0.04);
    prop.solidBox(STAIR.half * 2 + 0.1, BAND_HUT.floor, STAIR.out, {
      z: -HALF_Z - STAIR.out / 2,
    });
    byHand(prop, { lean: [0.006, -0.004] }, (hut) => {
      addFrame(hut);
      addFloor(hut);
      addBack(hut);
      const plan: RoofPlan = {
        minX: -HALF_X - 0.5,
        maxX: HALF_X + 0.5,
        halfZ: HALF_Z + 0.52,
        rise: 1.3,
        ridge: [-HALF_X + 0.45, HALF_X - 0.45],
      };
      const top = addThatch(hut, plan, { y: EAVE }, { hang: 0.22, hollow: true, large: 1.1 });
      addHips(hut, plan, EAVE);
      hut.solidBox(plan.maxX - plan.minX, top, plan.halfZ * 2, { y: EAVE });
    });
    addCloths(prop);
    addSign(prop, 'HỘI BÀI CHÒI');
  });
}

function addFrame(prop: PropBuilder): void {
  const [x, z] = [HALF_X - INSET, HALF_Z - INSET];
  const { floor } = BAND_HUT;
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const at = [side * x, end * z] as const;
      addCulm(prop, [at[0], -0.3, at[1]], [at[0], EAVE + 0.16, at[1]], 0.072, undefined, 8);
      prop.solidCylinder(0.08, EAVE - floor, { x: at[0], y: floor, z: at[1] });
      addTie(prop, [at[0], floor - 0.1, at[1]], 0.095, 'y');
      addTie(prop, [at[0], EAVE, at[1]], 0.095, 'y');
    }
    // Two shorter stilts under the middle of the floor.
    addCulm(prop, [side * 0.55, -0.2, -z], [side * 0.55, floor - 0.08, -z], 0.055);
    addCulm(prop, [side * x, 0.12, -z], [side * x, floor - 0.16, z], 0.03, PALETTE.bamboo, 5);
    addCulm(prop, [side * x, 0.12, z], [side * x, floor - 0.16, -z], 0.03, undefined, 5);
    // Low rails at both ends, which nobody jumps over: one gets up at the front.
    prop.solidBox(0.1, RAIL, z * 2, { x: side * x, y: floor });
    prop.barrierBox(0.1, EAVE - floor - RAIL, z * 2, { x: side * x, y: floor + RAIL });
    for (const [up, thick] of [
      [0.46, 0.036],
      [0.24, 0.022],
    ] as const)
      addCulm(prop, [side * x, floor + up, -z], [side * x, floor + up, z], thick, undefined, 5);
    for (let bar = 1; bar < 7; bar += 1) {
      const at = -z + (bar / 7) * z * 2;
      prop.shape(
        tube([side * x, floor, at], [side * x, floor + RAIL, at], 0.015, 4),
        PALETTE.bambooOld,
      );
    }
  }
  for (const end of [-1, 1]) {
    for (const y of [floor - 0.12, EAVE + 0.02])
      addCulm(prop, [-x - 0.2, y, end * z], [x + 0.2, y, end * z], 0.055);
    addCulm(prop, [end * x, EAVE + 0.08, -z - 0.2], [end * x, EAVE + 0.08, z + 0.2], 0.045);
  }
}

/** Boards on beams, a broad ladder up to them, and a mat for the band. */
function addFloor(prop: PropBuilder): void {
  const { floor, wide } = BAND_HUT;
  const boards = 9;
  for (let board = 0; board < boards; board += 1) {
    const x = -HALF_X + ((board + 0.5) / boards) * wide;
    const long = BAND_HUT.deep + 0.05 + (board % 3) * 0.03;
    const color = board % 4 === 1 ? PALETTE.bark : PALETTE.wood;
    prop.box(color, wide / boards - 0.02, 0.05, long, { x, y: floor - 0.05 }, 'wood');
  }
  const { out, half } = STAIR;
  for (const side of [-1, 0, 1])
    addCulm(prop, [side * half, 0, -HALF_Z - out], [side * half, floor + 0.04, -HALF_Z], 0.04);
  for (const share of [0.27, 0.54, 0.81]) {
    const [y, z] = [floor * share, -HALF_Z - out * (1 - share)];
    addCulm(prop, [-half - 0.06, y, z], [half + 0.06, y, z], 0.034);
  }
  prop.box('#C9A25C', 2.7, 0.016, 1.3, { y: floor, z: 0.12 });
  for (const z of [-0.42, 0.66]) prop.box('#4F8A5B', 2.56, 0.02, 0.08, { y: floor, z });
}

/** Woven bamboo closes the back, up to the eave. */
function addBack(prop: PropBuilder): void {
  const z = HALF_Z - INSET;
  const high = EAVE - BAND_HUT.floor - 0.12;
  prop.solidBox(HALF_X * 2 - 0.1, high, 0.1, { y: BAND_HUT.floor, z });
  prop.shape(woven(HALF_X * 2 - 0.2, high), PALETTE.strawShade, { y: BAND_HUT.floor, z });
}

/** The cloth behind the band with a sun on it like on an old drum, and those round the edges. */
function addCloths(prop: PropBuilder): void {
  const { floor } = BAND_HUT;
  const z = HALF_Z - INSET - 0.07;
  const [width, height] = [2.86, 1.62];
  const cloth = sheet({
    ...{ width, height, columns: 30, rows: 8 },
    depth: (across) => 0.02 + (Math.sin(across * 44) + 1) * 0.012,
    tone: (across, _down, tint) => {
      tint.set(RED).multiplyScalar(0.92 + Math.sin(across * 44) * 0.09);
    },
  });
  prop.shape(cloth, '#FFFFFF', { y: EAVE - 0.16, z });
  // A border of ribbon sewn on it.
  const border = 0.07;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - border);
    prop.box(GOLD, border, height - border, 0.01, {
      x,
      y: EAVE - 0.16 - height + border,
      z: z - 0.05,
    });
  }
  for (const y of [EAVE - 0.16 - border * 1.5, EAVE - 0.16 - height + border * 0.5])
    prop.box(GOLD, width - border, border, 0.01, { y, z: z - 0.05 });
  const sun = { y: floor + 1.28, z: z - 0.055 };
  const ring = (inner: number, outer: number): void => {
    prop.shape(
      turned(
        [
          [inner, 0],
          [outer, 0],
          [outer, 0.012],
          [inner, 0.012],
        ],
        26,
      ).rotateX(-Math.PI / 2),
      GOLD,
      sun,
    );
  };
  ring(0, 0.13);
  ring(0.36, 0.4);
  ring(0.47, 0.49);
  for (let ray = 0; ray < 12; ray += 1) {
    const angle = (ray / 12) * Math.PI * 2;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    prop.shape(tube([x * 0.12, y * 0.12, 0], [x * 0.34, y * 0.34, 0], 0.034, 4, 0.004), GOLD, sun);
  }
  // Before the floor, on both sides of the ladder, and under the eave.
  const wide = HALF_X - STAIR.half - 0.06;
  for (const side of [-1, 1])
    addValance(prop, {
      ...{ width: wide, height: 0.42, tongues: 4, colors: [RED, GOLD] },
      ...{ x: side * (HALF_X - wide / 2), y: floor - 0.02, z: -HALF_Z - 0.05 },
    });
  addValance(prop, {
    ...{ width: HALF_X * 2 + 0.1, height: 0.3, tongues: 13, colors: ['#3E6FB5', GOLD] },
    ...{ y: EAVE + 0.04, z: HALF_Z + 0.06 },
  });
}

/** The board under the front eave. */
function addSign(prop: PropBuilder, text: string): void {
  const [wide, tall] = [2.7, 0.46];
  const at = { y: EAVE - 0.42, z: -HALF_Z - 0.06 };
  // The camera stays in front of it: from behind there is nothing to be seen but this board.
  prop.solidBox(wide + 0.1, EAVE - at.y + 0.03, 0.2, { y: at.y - 0.03, z: at.z });
  prop.box(RED, wide, tall, 0.05, at);
  for (const y of [at.y - 0.03, at.y + tall - 0.02])
    prop.box(GOLD, wide + 0.1, 0.05, 0.075, { ...at, y });
  for (const side of [-1, 1])
    prop.box(GOLD, 0.05, tall, 0.075, { ...at, x: side * (wide / 2 + 0.025) });
  addLettering(prop, text, {
    ...{ x: 0, y: at.y + 0.08, z: at.z - 0.025 },
    ...{ height: 0.24, color: GOLD, depth: 0.025 },
  });
}
