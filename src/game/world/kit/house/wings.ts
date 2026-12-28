import { BoxGeometry, ExtrudeGeometry, Shape } from 'three';
import { PALETTE } from '../../../../data/palette';
import { applyBoxUv, applyRidgeUv } from '../../surfaces';
import type { PropBuilder, WorldBuilder } from '../../WorldBuilder';
import { COUNTRY_HOUSE_ANNEX, ROOF_THICKNESS, type CountryHouseFrame } from '../countryHouseFrame';
import { createEarthWalls } from '../earthWalls';
import { tube } from '../shapes';
import { addThatch } from '../thatch';
import { addTileEnds, age, createSlab } from '../tiles';
import type { HouseSite } from './site';

/** The wing's front wall stands this far behind the front wall of the house. */
const SETBACK = 0.6;
const WALL_HEIGHT = 2.36;
/** Underside of the thatch at its edge, and how far it reaches past the walls. */
const EAVE = 2.26;
/** Its straw reaches this far beyond the eaves. */
const FRINGE = 0.14;
const OVERHANG = 0.25;
const PITCH = 0.55;
/** How far the ridge stops short of the outer eave, which makes that end hipped. */
const HIP = 0.95;
const RIDGE_POLE = 0.035;

/** A kitchen wing against one gable wall: `side` is -1 on the house's left (-X), 1 on its right. */
export type HouseWing = (world: WorldBuilder, site: HouseSite, side: -1 | 1) => void;

/** The ground that a wing stands on. */
function lotOf({ width, depth, front }: CountryHouseFrame, side: -1 | 1) {
  const inner = (side * width) / 2;
  return {
    /** Where it meets the house, its own middle, and its outer wall. */
    inner,
    x: inner + (side * COUNTRY_HOUSE_ANNEX) / 2,
    outer: inner + side * COUNTRY_HOUSE_ANNEX,
    length: depth - SETBACK,
    z: (SETBACK + front + depth / 2) / 2,
    face: front + SETBACK,
  };
}

/** A door of planks on two battens. */
function addPlankDoor(prop: PropBuilder, x: number, face: number): void {
  prop.box(PALETTE.woodDark, 0.96, 1.9, 0.05, { x, z: face - 0.015 }, 'wood');
  prop.box(PALETTE.wood, 0.8, 1.8, 0.04, { x, y: 0.02, z: face - 0.035 }, 'wood');
  for (const y of [0.4, 1.4])
    prop.box(PALETTE.woodDark, 0.8, 0.09, 0.03, { x, y, z: face - 0.06 }, 'wood');
}

/** Window in the end wall, to let the smoke out. */
function addSmokeWindow(prop: PropBuilder, outer: number, side: -1 | 1, z: number): void {
  prop.box(PALETTE.soil, 0.03, 0.5, 0.7, { x: outer + side * 0.005, y: 1.25, z });
  for (const across of [-0.12, 0.12])
    prop.box(PALETTE.wood, 0.05, 0.5, 0.05, { x: outer + side * 0.03, y: 1.25, z: z + across });
}

/**
 * Bếp mái lá: earthen walls under a lower thatched roof that tucks in below the tiles, with a plank
 * door and a small barred window.
 */
export const thatchedWing: HouseWing = (world, { frame, solid }, side) => {
  const { x, z, inner, outer, length, face } = lotOf(frame, side);
  world.place({}, (prop) => {
    // The roof, in coordinates whose origin is the middle of the wing.
    const half = COUNTRY_HOUSE_ANNEX / 2;
    const halfZ = length / 2 + OVERHANG;
    const [minX, maxX] = side > 0 ? [-half, half + OVERHANG] : [-half - OVERHANG, half];
    const ridge = side > 0 ? ([minX, maxX - HIP] as const) : ([minX + HIP, maxX] as const);
    const rise = addThatch(
      prop,
      { minX, maxX, halfZ, rise: PITCH * halfZ, ridge },
      { x, y: EAVE, z },
    );
    const top = EAVE + rise + RIDGE_POLE;
    // A pole holds down the ridge; it sticks out over the hipped end.
    const [wallEnd, hipEnd] = side > 0 ? ridge : [ridge[1], ridge[0]];
    const pole = tube([x + wallEnd, top, z], [x + hipEnd + side * 0.2, top, z], RIDGE_POLE);
    prop.shape(pole, PALETTE.bambooOld);

    if (solid) {
      prop.solidBox(COUNTRY_HOUSE_ANNEX, top + RIDGE_POLE, length, { x, z });
      // The thatch hangs low enough to bump a head on.
      const eaves = { x: x + (side * (OVERHANG + FRINGE)) / 2, y: EAVE, z };
      const reach = COUNTRY_HOUSE_ANNEX + OVERHANG + FRINGE;
      prop.solidBox(reach, top + RIDGE_POLE - EAVE, (halfZ + FRINGE) * 2, eaves);
    }

    // Let into the wall of the house, so that no rounded corner shows a gap there.
    const walls = createEarthWalls(COUNTRY_HOUSE_ANNEX + 0.2, WALL_HEIGHT, length);
    prop.shape(walls, PALETTE.earthWall, { x: x - side * 0.1, z }, 'plaster');
    addPlankDoor(prop, inner + side * (COUNTRY_HOUSE_ANNEX / 2 - 0.3), face);
    addSmokeWindow(prop, outer, side, z);
  });
};

/** A roof of tiles that leans on the house: its height where it meets the wall, and at its edge. */
const LEAN = { high: 2.98, low: 2.3, over: 0.25 } as const;
/** Bricks with a gap between them, high in the wall over the hearth. */
const VENT = { rows: 3, columns: 4 } as const;

/** Chái bếp: a lean-to of bare brick under tiles that slope away from the house. */
export const leanToWing: HouseWing = (world, { frame, solid, look }, side) => {
  const { x, z, inner, outer, length, face } = lotOf(frame, side);
  const run = COUNTRY_HOUSE_ANNEX + LEAN.over;
  const pitch = (LEAN.high - LEAN.low) / run;
  const long = length + LEAN.over * 2;
  world.place({}, (prop) => {
    const top = LEAN.high + ROOF_THICKNESS + 0.1;
    if (solid) {
      prop.solidBox(COUNTRY_HOUSE_ANNEX, top, length, { x, z });
      const eaves = { x: x + (side * (LEAN.over + 0.08)) / 2, y: LEAN.low - 0.04, z };
      prop.solidBox(run + 0.08, top - eaves.y, long + 0.16, eaves);
    }
    // The end walls go on up under the slope.
    const low = LEAN.low + pitch * LEAN.over;
    const outline = new Shape().moveTo(0, 0).lineTo(side * COUNTRY_HOUSE_ANNEX, 0);
    outline
      .lineTo(side * COUNTRY_HOUSE_ANNEX, low)
      .lineTo(0, LEAN.high)
      .closePath();
    const walls = new ExtrudeGeometry(outline, { depth: length, bevelEnabled: false });
    applyBoxUv(walls, 'brick');
    prop.shape(walls, PALETTE.white, { x: inner, z: z - length / 2 }, 'brick');
    const foot = { x, z };
    prop.box(PALETTE.concrete, COUNTRY_HOUSE_ANNEX + 0.06, 0.24, length + 0.06, foot, 'plaster');
    addPlankDoor(prop, inner + side * (COUNTRY_HOUSE_ANNEX / 2 - 0.3), face);
    for (let row = 0; row < VENT.rows; row += 1)
      for (let column = 0; column < VENT.columns; column += 1)
        prop.box(PALETTE.soil, 0.03, 0.09, 0.14, {
          x: outer + side * 0.004,
          y: 1.5 + row * 0.18,
          z: z + (column - (VENT.columns - 1) / 2) * 0.24,
        });
  });
  // Turned like this, its slope runs from the wall of the house along +Z.
  world.place({ x: inner, z, yaw: (side * Math.PI) / 2 }, (prop) => {
    const slope = Math.atan(pitch);
    const [cos, sin] = [Math.cos(slope), Math.sin(slope)];
    const slab = createSlab(long, ROOF_THICKNESS, run / cos)
      .rotateX(slope)
      .translate(
        0,
        (LEAN.high + LEAN.low) / 2 + (cos * ROOF_THICKNESS) / 2,
        run / 2 + (sin * ROOF_THICKNESS) / 2,
      );
    applyRidgeUv(slab, 'x');
    prop.shape(age(slab, long, run), look.roof, {}, 'roof');
    const eave = LEAN.low + 0.05;
    addTileEnds(prop, [0.1 - long / 2, eave, run], [long / 2 - 0.1, eave, run]);
    for (const end of [-1, 1]) {
      const verge = new BoxGeometry(0.16, 0.07, run / cos)
        .rotateX(slope)
        .translate(
          end * (long / 2 - 0.06),
          (LEAN.high + LEAN.low) / 2 + ROOF_THICKNESS + 0.04,
          run / 2,
        );
      prop.shape(verge, PALETTE.wallWhite);
    }
    // Mortar where the tiles meet the wall.
    prop.box(PALETTE.wallWhite, long, 0.09, 0.12, { y: LEAN.high + 0.1, z: 0.05 });
  });
};
