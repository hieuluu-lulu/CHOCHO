import { CylinderGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyRidgeUv } from '../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { createPitchedRoof, type RoofPlan } from './countryParts';
import { createEarthWalls } from './earthWalls';
import { tube } from './shapes';
import { addThatch } from './thatch';
import { addRidgeTiles, addTileEnds } from './tiles';

const WALL_HEIGHT = 2.4;
/** Underside of the roof at its edge, and how far it reaches past the walls. */
const EAVE = 2.26;
/** Straw and tile ends reach this far beyond the eaves. */
const FRINGE = 0.14;
const OVERHANG = 0.28;
const PITCH = 0.6;
/** Run of a hipped end for every meter the roof rises: steep, as on a small roof. */
const HIP_RUN = 0.8;
const POLE = 0.035;
/** Firewood is stacked this deep against the wall: shallow enough to count as part of it. */
const LOG_LENGTH = 0.11;

export interface ShedOptions extends Offset {
  readonly width?: number;
  readonly depth?: number;
  readonly roof?: 'thatch' | 'tile';
}

/**
 * Kitchen hut or animal shed, its door towards -Z: earthen walls under a hipped roof of thatch or
 * tiles, with firewood stacked against its right wall. It blocks as one box up to its ridge; the
 * low eaves around it block from head height.
 */
export function addShed(
  world: WorldBuilder,
  { width = 3.2, depth = 2.6, roof = 'thatch', ...origin }: ShedOptions,
): void {
  world.place(origin, (prop) => {
    const halfX = width / 2 + OVERHANG;
    const halfZ = depth / 2 + OVERHANG;
    const rise = PITCH * halfZ;
    const ridge = Math.max(halfX - rise * HIP_RUN, 0.1);
    const plan: RoofPlan = { minX: -halfX, maxX: halfX, halfZ, rise, ridge: [-ridge, ridge] };
    const top = EAVE + (roof === 'thatch' ? addThatchedRoof(prop, plan) : addTiledRoof(prop, plan));
    prop.solidBox(width, top, depth);
    prop.solidBox((halfX + FRINGE) * 2, top - EAVE, (halfZ + FRINGE) * 2, { y: EAVE });

    prop.shape(createEarthWalls(width, WALL_HEIGHT, depth), PALETTE.earthWall, {}, 'plaster');
    addFront(prop, -depth / 2, width);
    addFirewood(prop, width / 2);
  });
}

/** Thatch held down by a pole along the ridge and two pairs of crossed sticks. Returns its height. */
function addThatchedRoof(prop: PropBuilder, plan: RoofPlan): number {
  const ridge = EAVE + addThatch(prop, plan, { y: EAVE }, { hang: 0.05 }) + POLE;
  const [from, to] = plan.ridge;
  prop.shape(tube([from - 0.15, ridge, 0], [to + 0.15, ridge, 0], POLE), PALETTE.bambooOld);
  for (const x of [from * 0.6, to * 0.6]) {
    for (const side of [-1, 1]) {
      const stick = tube([x, ridge - 0.3, side * 0.3], [x, ridge + 0.14, side * -0.07], 0.022, 4);
      prop.shape(stick, PALETTE.bambooOld);
    }
  }
  return ridge + 0.17 - EAVE;
}

/** Tiles on all four slopes, with round ones over the ridge and the hips. Returns its height. */
function addTiledRoof(prop: PropBuilder, plan: RoofPlan): number {
  const tiles = createPitchedRoof(plan);
  applyRidgeUv(tiles, 'x');
  prop.shape(tiles, PALETTE.white, { y: EAVE }, 'roof');
  const { minX, maxX, halfZ } = plan;
  for (const side of [-1, 1]) {
    addTileEnds(prop, [minX, EAVE, side * halfZ], [maxX, EAVE, side * halfZ]);
    const end = side < 0 ? minX : maxX;
    addTileEnds(prop, [end, EAVE, -halfZ], [end, EAVE, halfZ]);
  }
  const [from, to] = plan.ridge;
  const top = EAVE + plan.rise;
  addRidgeTiles(prop, [from, top, 0], [to, top, 0]);
  for (const side of [-1, 1]) {
    addRidgeTiles(prop, [minX, EAVE + 0.02, side * halfZ], [from, top, 0]);
    addRidgeTiles(prop, [maxX, EAVE + 0.02, side * halfZ], [to, top, 0]);
  }
  return plan.rise + 0.04;
}

/** The door is this share of the width to the left of the middle. */
export const SHED_DOOR = 0.14;

/** Plank door to the left and a small barred opening to the right. */
function addFront(prop: PropBuilder, front: number, width: number): void {
  const door = -width * SHED_DOOR;
  prop.box(PALETTE.woodDark, 0.92, 1.86, 0.05, { x: door, z: front - 0.015 }, 'wood');
  prop.box(PALETTE.wood, 0.76, 1.76, 0.04, { x: door, y: 0.02, z: front - 0.035 }, 'wood');
  for (const y of [0.38, 1.36]) {
    prop.box(PALETTE.woodDark, 0.76, 0.09, 0.03, { x: door, y, z: front - 0.06 }, 'wood');
  }
  const opening = width * 0.27;
  prop.box(PALETTE.soil, 0.52, 0.42, 0.03, { x: opening, y: 1.3, z: front - 0.005 });
  for (const across of [-0.09, 0.09]) {
    prop.box(PALETTE.wood, 0.045, 0.42, 0.045, { x: opening + across, y: 1.3, z: front - 0.03 });
  }
}

/** Split logs stacked end-on against the wall at `x`, three rows high. */
function addFirewood(prop: PropBuilder, x: number): void {
  const colors = [PALETTE.wood, PALETTE.bark, PALETTE.woodDark] as const;
  const rows = [3, 2, 1];
  rows.forEach((logs, row) => {
    for (let log = 0; log < logs; log += 1) {
      const end = new CylinderGeometry(0.1, 0.1, LOG_LENGTH, 5).rotateZ(Math.PI / 2);
      const z = 0.2 + (log - (logs - 1) / 2) * 0.22;
      const color = colors[(row + log) % colors.length] ?? PALETTE.wood;
      prop.shape(end, color, { x: x + LOG_LENGTH / 2, y: 0.1 + row * 0.19, z });
    }
  });
}
