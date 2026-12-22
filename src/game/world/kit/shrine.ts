import { BoxGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { faceted, turned } from './shapes';
import { createRidgeCap } from './walls';

const PLINTH = { width: 1.1, depth: 0.9, height: 0.85 };
const LEDGE = 0.07;
const BODY = { width: 0.8, depth: 0.6, height: 0.75, z: 0.12 };
/** The roof reaches this far from the middle: no further past the plinth than a body may overlap. */
const ROOF = { halfLength: 0.63, halfWidth: 0.53, peak: 0.42 };
/** Nothing of the shrine reaches higher. */
const TOP = 2.5;

/**
 * Miếu nhỏ: a wayside shrine for the foot of the old tree, facing -Z. A little limewashed house
 * with a tiled roof on a brick plinth, with an incense bowl and an offering of fruit on the ledge
 * in front of it.
 */
export function addShrine(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(PLINTH.width, TOP, PLINTH.depth);

    prop.box(PALETTE.moss, PLINTH.width + 0.12, 0.14, PLINTH.depth + 0.12, {}, 'brick');
    prop.box(PALETTE.white, PLINTH.width, PLINTH.height, PLINTH.depth, {}, 'brick');
    const ledge = { y: PLINTH.height };
    prop.box(PALETTE.stone, PLINTH.width + 0.1, LEDGE, PLINTH.depth + 0.1, ledge, 'plaster');

    const floor = PLINTH.height + LEDGE;
    const body = { y: floor, z: BODY.z };
    prop.box(PALETTE.limewash, BODY.width, BODY.height, BODY.depth, body, 'plaster');
    addDoorway(prop, floor, BODY.z - BODY.depth / 2);
    addRoof(prop, floor + BODY.height);
    addOfferings(prop, floor);
  });
}

/** Dark opening in a red frame, under a gilded name board. */
function addDoorway(prop: PropBuilder, floor: number, front: number): void {
  prop.box(PALETTE.soil, 0.34, 0.46, 0.02, { y: floor + 0.06, z: front - 0.005 });
  for (const side of [-1, 1]) {
    prop.box(PALETTE.paperRed, 0.06, 0.5, 0.03, {
      x: side * 0.2,
      y: floor + 0.06,
      z: front - 0.01,
    });
  }
  prop.box(PALETTE.paperRed, 0.5, 0.08, 0.03, { y: floor + 0.54, z: front - 0.01 });
  prop.box(PALETTE.gold, 0.26, 0.04, 0.035, { y: floor + 0.56, z: front - 0.012 });
}

/** Tiled ridge roof along X, its ridge ends turned up, under a gilded gourd. */
function addRoof(prop: PropBuilder, eaves: number): void {
  const cap = createRidgeCap(ROOF.halfLength * 2, ROOF.halfWidth, ROOF.peak);
  prop.shape(cap, PALETTE.white, { y: eaves, yaw: Math.PI / 2 }, 'roof');
  const ridge = eaves + ROOF.peak - 0.06;
  prop.box(PALETTE.roofDark, ROOF.halfLength * 2 + 0.04, 0.1, 0.14, { y: ridge });
  for (const end of [-1, 1]) {
    const tip = new BoxGeometry(0.26, 0.08, 0.12)
      .rotateZ(end * 0.6)
      .translate(end * 0.53, ridge + 0.17, 0);
    prop.shape(tip, PALETTE.wallWhite);
  }
  const gourd = turned(
    [
      [0, 0],
      [0.07, 0.02],
      [0.09, 0.11],
      [0.04, 0.19],
      [0.06, 0.26],
      [0, 0.34],
    ],
    5,
  );
  prop.shape(faceted(gourd), PALETTE.gold, { y: ridge + 0.1 });
}

/** Bronze bowl with three sticks of incense, and two oranges beside it. */
function addOfferings(prop: PropBuilder, floor: number): void {
  const z = -0.32;
  const bowl = turned(
    [
      [0, 0],
      [0.06, 0],
      [0.1, 0.08],
      [0.085, 0.1],
    ],
    6,
  );
  prop.shape(faceted(bowl), PALETTE.gateCharcoal, { y: floor, z });
  for (const x of [-0.03, 0, 0.03]) {
    prop.box(PALETTE.paperRed, 0.012, 0.2, 0.012, { x, y: floor + 0.08, z: z + Math.abs(x) });
  }
  for (const x of [0.26, 0.36]) {
    prop.box(PALETTE.warningOrange, 0.08, 0.08, 0.08, { x, y: floor, z, yaw: x * 9 });
  }
}
