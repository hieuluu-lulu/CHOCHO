import { BoxGeometry, MathUtils } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyBoxUv } from '../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { tube, type Point } from './shapes';
import { createRidgeCap } from './walls';

/** Room that the gate takes on each side of its opening, for a pillar or a post. */
export const COUNTRY_GATE_PILLAR = 0.45;

/** How far the leaves have swung into the yard. */
const SWING = MathUtils.degToRad(100);
const LEAF_SOLID = 0.08;
/** A leaf hangs this far outside the opening, so that nothing of it reaches in. */
const HINGE_INSET = 0.04;
const PILLAR_HEIGHT = 2.35;
/** Underside of the roof across the pillars, and how high a leaf blocks the way. */
const ROOF_UNDERSIDE = 2.45;
const ROOF = { halfDepth: 0.5, lintel: 0.16, peak: 0.42, top: 0.8 };
const PLANK_LEAF = { height: 1.7, blocks: 2.4, planks: 4, thickness: 0.04 };
/** The bamboo gate is as low as the fence it stands in: it can be jumped. */
const BAMBOO = { post: 1.1, radius: 0.065, solid: 0.2, blocks: 1, rail: 0.025, cells: 4 };

export interface CountryGateOptions extends Offset {
  /** Width of the opening. */
  readonly width?: number;
  /** Brick pillars under a small tiled roof with two plank leaves, or bamboo posts and a lattice. */
  readonly style?: 'tile' | 'bamboo';
}

/**
 * Gate of a country yard, centred on its opening in a fence that runs along X, and facing -Z. It
 * always stands open, its leaves swung into the yard, which is towards +Z. Fences meet it
 * `COUNTRY_GATE_PILLAR` beyond either side of the opening.
 */
export function addCountryGate(
  world: WorldBuilder,
  { width = 2.2, style = 'tile', ...origin }: CountryGateOptions,
): void {
  world.place(origin, (prop) => {
    if (style === 'tile') addTiledGate(prop, width);
    else addBambooGate(prop, width);
  });
}

/** Where a leaf is: hinged at `hingeX` and reaching from there in the direction `yaw` turns +X to. */
interface Hang {
  readonly hingeX: number;
  readonly yaw: number;
}

/** A spot `reach` along a leaf from its hinge. */
function along({ hingeX, yaw }: Hang, reach: number, y: number): Required<Offset> {
  return { x: hingeX + Math.cos(yaw) * reach, y, z: -Math.sin(yaw) * reach, yaw };
}

function addTiledGate(prop: PropBuilder, width: number): void {
  const half = width / 2;
  for (const side of [-1, 1]) {
    const x = side * (half + COUNTRY_GATE_PILLAR / 2);
    prop.solidBox(COUNTRY_GATE_PILLAR, ROOF_UNDERSIDE, COUNTRY_GATE_PILLAR, { x });
    const foot = COUNTRY_GATE_PILLAR + 0.08;
    prop.box(PALETTE.moss, foot, 0.32, foot, { x }, 'brick');
    const shaft = { x, y: 0.32 };
    prop.box(
      PALETTE.white,
      COUNTRY_GATE_PILLAR,
      PILLAR_HEIGHT - 0.32,
      COUNTRY_GATE_PILLAR,
      shaft,
      'brick',
    );
    const cap = COUNTRY_GATE_PILLAR + 0.1;
    prop.box(
      PALETTE.wallWhite,
      cap,
      ROOF_UNDERSIDE - PILLAR_HEIGHT,
      cap,
      { x, y: PILLAR_HEIGHT },
      'plaster',
    );
    // A red paper couplet on the face of each pillar.
    const face = -COUNTRY_GATE_PILLAR / 2;
    prop.box(PALETTE.paperRed, 0.2, 1.1, 0.02, { x, y: 0.95, z: face - 0.01 });
    for (const lift of [0.28, 0.72]) {
      prop.box(PALETTE.gold, 0.09, 0.13, 0.01, { x, y: 0.95 + lift, z: face - 0.022 });
    }

    const hang = { hingeX: side * (half + HINGE_INSET), yaw: side < 0 ? -SWING : Math.PI + SWING };
    const length = half - 0.01;
    const middle = along(hang, length / 2, 0);
    prop.solidBox(length, PLANK_LEAF.blocks, LEAF_SOLID, middle);
    addPlankLeaf(prop, hang, length);
  }
  addRoof(prop, width + COUNTRY_GATE_PILLAR * 2);
}

/** Lintel and tiled ridge roof across both pillars, its ridge ends turned up. */
function addRoof(prop: PropBuilder, span: number): void {
  const length = span + 0.6;
  prop.solidBox(length, ROOF.top, ROOF.halfDepth * 2, { y: ROOF_UNDERSIDE });
  prop.box(PALETTE.woodDark, span + 0.1, ROOF.lintel, 0.3, { y: ROOF_UNDERSIDE }, 'wood');
  const tiles = ROOF_UNDERSIDE + ROOF.lintel;
  const cap = createRidgeCap(length, ROOF.halfDepth, ROOF.peak);
  prop.shape(cap, PALETTE.white, { y: tiles, yaw: Math.PI / 2 }, 'roof');
  const ridge = tiles + ROOF.peak - 0.06;
  prop.box(PALETTE.wallWhite, length + 0.04, 0.09, 0.14, { y: ridge });
  for (const end of [-1, 1]) {
    const tip = new BoxGeometry(0.3, 0.08, 0.14)
      .rotateZ(end * 0.5)
      .translate(end * (length / 2 - 0.08), ridge + 0.13, 0);
    prop.shape(tip, PALETTE.wallWhite);
  }
}

/** Leaf of upright planks on two ledges and a brace, with an iron ring to pull it by. */
function addPlankLeaf(prop: PropBuilder, hang: Hang, length: number): void {
  const { planks, thickness } = PLANK_LEAF;
  const plank = length / planks;
  for (let i = 0; i < planks; i += 1) {
    // Planks of uneven length, as they were sawn.
    const height = PLANK_LEAF.height - (i % 2) * 0.05;
    const at = along(hang, (i + 0.5) * plank, 0.06);
    prop.box(PALETTE.woodDark, plank - 0.012, height - 0.06, thickness, at, 'wood');
  }
  /** A strip nailed to the face of the planks; `tilt` leans it. */
  const strip = (width: number, tilt: number, y: number): void => {
    const geometry = new BoxGeometry(width, 0.1, 0.025);
    applyBoxUv(geometry, 'wood');
    geometry.rotateZ(tilt).translate(0, 0, thickness / 2 + 0.012);
    prop.shape(geometry, PALETTE.bark, along(hang, length / 2, y), 'wood');
  };
  const [low, high] = [0.4, 1.35];
  strip(length - 0.04, 0, low);
  strip(length - 0.04, 0, high);
  const span = length - 0.16;
  strip(Math.hypot(span, high - low) - 0.06, Math.atan2(high - low, span), (low + high) / 2);
  prop.box(PALETTE.gateCharcoal, 0.07, 0.07, 0.07, along(hang, length - 0.12, 0.95));
}

function addBambooGate(prop: PropBuilder, width: number): void {
  const half = width / 2;
  for (const side of [-1, 1]) {
    const x = side * (half + COUNTRY_GATE_PILLAR / 2);
    prop.solidBox(BAMBOO.solid, BAMBOO.blocks, BAMBOO.solid, { x });
    prop.cylinder(PALETTE.bambooOld, BAMBOO.radius, BAMBOO.post, { x, sides: 6 });
  }

  // One leaf for the whole opening, hung on the left post.
  const hang = { hingeX: -(half + COUNTRY_GATE_PILLAR / 2 - BAMBOO.solid / 2 - 0.02), yaw: -SWING };
  const length = width;
  prop.solidBox(length, BAMBOO.blocks, LEAF_SOLID, along(hang, length / 2, 0));

  const spot = (reach: number, y: number): Point => {
    const { x, z } = along(hang, reach, y);
    return [x, y, z];
  };
  const [low, high] = [0.14, 0.92];
  const rod = (from: Point, to: Point, sides: number, color: string): void => {
    prop.shape(tube(from, to, BAMBOO.rail, sides), color);
  };
  for (const y of [low, high]) rod(spot(0, y), spot(length, y), 5, PALETTE.bambooOld);
  for (const reach of [0.03, length - 0.03]) {
    rod(spot(reach, 0.05), spot(reach, 1), 5, PALETTE.bambooOld);
  }
  const cell = length / BAMBOO.cells;
  for (let i = 0; i < BAMBOO.cells; i += 1) {
    rod(spot(i * cell, low), spot((i + 1) * cell, high), 4, PALETTE.bamboo);
    rod(spot((i + 1) * cell, low), spot(i * cell, high), 4, PALETTE.bamboo);
  }
}
