import { PALETTE } from '../../../../data/palette';
import { createRandom } from '../../../../utils/createRandom';
import { Leaves } from '../../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../../WorldBuilder';
import { addCulm, addTie, woven } from '../bambooWork';
import { Facets } from '../facets';
import { blockUp } from '../homeFurniture';
import { shaded } from '../loft';
import { tube, type Point } from '../shapes';
import { addThatch } from '../thatch';
import { addStrawNest, closeWithStraw, hangFromEdges, HOLLOW } from './straw';

/**
 * The coop from above, its front towards -Z. Its floor lies on stilts; the hens go up a ladder at
 * its left side, and the nest is behind an opening in the front.
 */
export const COOP = {
  width: 1.5,
  depth: 1.35,
  floor: 0.5,
  eaves: 1.16,
  /** The hollow of the nest is where the eggs lie. */
  nest: { x: -0.05, y: 0.6, z: -0.12, radius: 0.3 },
  opening: { from: -0.42, to: 0.32, low: 0.62, high: 1.02 },
  /** The little door, in the left side, and the ladder down from it. */
  hatch: { z: -0.18, width: 0.34, height: 0.44 },
  ladder: { foot: -1.5, width: 0.24 },
} as const;

const SLAT = { pitch: 0.088, radius: 0.013 } as const;
const RAIL = 0.021;
const POST = 0.042;
const LADDER_RUNGS = 7;

/** Upright slats of split bamboo from one point to another along a side, but for a gap in them. */
function addSlats(
  prop: PropBuilder,
  at: (along: number, y: number) => Point,
  [from, to]: readonly [number, number],
  gap: { readonly from: number; readonly to: number; readonly low: number; readonly high: number },
): void {
  const { floor, eaves } = COOP;
  const count = Math.round((to - from) / SLAT.pitch);
  for (let slat = 0; slat <= count; slat += 1) {
    const along = from + (slat / count) * (to - from);
    const color = slat % 3 === 0 ? PALETTE.bamboo : PALETTE.bambooOld;
    const stick = (low: number, high: number): void => {
      if (high - low < 0.03) return;
      prop.shape(tube(at(along, low), at(along, high), SLAT.radius, 4), color);
    };
    if (along <= gap.from || along >= gap.to) stick(floor - 0.03, eaves);
    else {
      stick(floor - 0.03, gap.low);
      stick(gap.high, eaves);
    }
  }
}

function addWalls(prop: PropBuilder): void {
  const { width, depth, floor, eaves, opening, hatch } = COOP;
  const [halfX, halfZ] = [width / 2, depth / 2];
  const front = (along: number, y: number): Point => [along, y, -halfZ];
  const side =
    (x: number) =>
    (along: number, y: number): Point => [x, y, along];
  const door = { from: hatch.z - hatch.width / 2, to: hatch.z + hatch.width / 2 };
  const none = { from: 9, to: 9, low: 0, high: 0 };
  addSlats(prop, front, [-halfX, halfX], opening);
  addSlats(prop, side(-halfX), [-halfZ, halfZ], {
    ...door,
    low: floor,
    high: floor + hatch.height,
  });
  addSlats(prop, side(halfX), [-halfZ, halfZ], none);
  // Closed against the wind at the back.
  prop.shape(woven(width, eaves - floor), PALETTE.bambooOld, { y: floor, z: halfZ });

  const rail = (from: Point, to: Point): void => {
    addCulm(prop, from, to, RAIL, PALETTE.bambooOld, 5);
  };
  for (const y of [floor + 0.02, eaves - 0.03]) {
    for (const z of [-halfZ - 0.02, halfZ + 0.02])
      rail([-halfX - 0.05, y, z], [halfX + 0.05, y, z]);
    for (const x of [-halfX - 0.02, halfX + 0.02])
      rail([x, y, -halfZ - 0.05], [x, y, halfZ + 0.05]);
  }
  // Round the opening for the eggs, with a sill that one can lean on.
  for (const y of [opening.low, opening.high])
    rail([opening.from - 0.05, y, -halfZ - 0.02], [opening.to + 0.05, y, -halfZ - 0.02]);
  for (const x of [opening.from, opening.to])
    rail([x, opening.low, -halfZ - 0.02], [x, opening.high, -halfZ - 0.02]);
  // The little door is a mat that is pulled up on a string, and hangs over its hole by day.
  const mat = woven(hatch.width + 0.06, hatch.height * 0.72).rotateY(Math.PI / 2);
  prop.shape(mat, PALETTE.straw, { x: -halfX - 0.03, y: floor + hatch.height * 0.78, z: hatch.z });
}

function addFrame(prop: PropBuilder): void {
  const { width, depth, floor, eaves } = COOP;
  const [halfX, halfZ] = [width / 2, depth / 2];
  for (const x of [-halfX, halfX])
    for (const z of [-halfZ, halfZ]) {
      addCulm(prop, [x * 1.04, 0, z * 1.04], [x, eaves + 0.03, z], POST, undefined, 7);
      addTie(prop, [x, floor, z], POST * 1.3, 'y');
      addTie(prop, [x, eaves - 0.03, z], POST * 1.25, 'y');
    }
  // Braced under the floor, where no dog gets through either.
  addCulm(prop, [-halfX, 0.08, halfZ], [halfX, floor - 0.06, halfZ], RAIL);
  addCulm(prop, [halfX, 0.08, -halfZ], [halfX, floor - 0.06, halfZ], RAIL);
  // The floor: split culms side by side, their ends showing at both sides.
  const strips = 11;
  for (let strip = 0; strip < strips; strip += 1) {
    const z = ((strip + 0.5) / strips - 0.5) * (depth - 0.02);
    const past = halfX + 0.04 + (strip % 3) * 0.015;
    const color = strip % 2 === 0 ? PALETTE.bambooOld : PALETTE.straw;
    prop.box(color, past * 2, 0.025, depth / strips - 0.012, { y: floor - 0.02, z });
  }
}

/** A plank with rungs nailed across it, which hens walk up. */
function addLadder(prop: PropBuilder): void {
  const { width, floor, hatch, ladder } = COOP;
  const top = -width / 2 - 0.02;
  const half = ladder.width / 2;
  const at = (share: number, z: number, lift = 0): Point => [
    ladder.foot + (top - ladder.foot) * share,
    0.02 + (floor - 0.03) * share + lift,
    hatch.z + z,
  ];
  for (const z of [-half + 0.03, half - 0.03]) addCulm(prop, at(0, z), at(1, z), 0.022);
  for (let rung = 0; rung < LADDER_RUNGS; rung += 1) {
    const share = (rung + 0.6) / LADDER_RUNGS;
    const reach = half + 0.02 + (rung % 2) * 0.015;
    prop.shape(
      tube(at(share, -reach, 0.024), at(share, reach, 0.024), 0.014, 5),
      PALETTE.bambooOld,
    );
  }
  const middle = (ladder.foot + top) / 2;
  prop.solidBox(top - ladder.foot - 0.1, floor * 0.7, ladder.width, { x: middle, z: hatch.z });
}

/**
 * Chuồng gà: a coop of bamboo on stilts under a roof of thatch, airy at the front and at its sides,
 * with a nest of straw that one can reach into.
 */
export function addChickenCoop(world: WorldBuilder, origin: Offset): void {
  const { width, depth, floor, eaves, nest } = COOP;
  world.place(origin, (prop) => {
    blockUp(prop, width, eaves, depth);
    addFrame(prop);
    addWalls(prop);
    addLadder(prop);
    const { x, y, z, radius } = nest;
    const height = (y - floor) / HOLLOW;
    addStrawNest(prop, { x, y: floor, z, halfX: radius, halfZ: radius * 0.92, height, seed: 7 });

    const plan = {
      ...{ minX: -width / 2 - 0.2, maxX: width / 2 + 0.2, halfZ: depth / 2 + 0.24, rise: 0.5 },
      ridge: [-width / 2 - 0.2, width / 2 + 0.2] as const,
    };
    addThatch(prop, plan, { y: eaves }, { hollow: true, large: 0.8 });
    // The gables are closed with straw as well, in the shade of the roof.
    const random = createRandom(23);
    const straw = new Leaves();
    for (const end of [-1, 1] as const) {
      hangFromEdges(straw, plan, { x: end * plan.maxX, out: end }, random);
      closeWithStraw(
        straw,
        { halfZ: depth / 2, rise: 0.4 },
        { x: (end * width) / 2, out: end },
        random,
      );
      const wall = end * (width / 2);
      const gable = new Facets().triangle(
        [wall, eaves, -depth / 2],
        [wall, eaves, depth / 2],
        [wall, eaves + 0.4, 0],
        [0, eaves, 0],
      );
      prop.shape(
        shaded(gable.build(), ({ y: up }) => 1 - (up - eaves) * 0.6),
        PALETTE.strawShade,
      );
    }
    prop.sheet(straw.build(), PALETTE.straw, { y: eaves });
  });
}
