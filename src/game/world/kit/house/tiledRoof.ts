import { BoxGeometry, ExtrudeGeometry, Shape, Vector2 } from 'three';
import { PALETTE } from '../../../../data/palette';
import { applyBoxUv, applyRidgeUv } from '../../surfaces';
import type { PropBuilder } from '../../WorldBuilder';
import {
  COUNTRY_HOUSE_VERANDA,
  OVERHANG,
  ROOF_PITCH,
  ROOF_THICKNESS,
  type CountryHouseFrame,
} from '../countryHouseFrame';
import { age, createSlab, addTileEnds } from '../tiles';
import { bayOf } from './bay';
import type { HouseModule } from './site';

/** Limewashed strip of mortar that holds down the tiles along a gable edge. */
const VERGE = { width: 0.2, height: 0.08 } as const;
const RIDGE_BEAM = { height: 0.2, depth: 0.32 } as const;

/**
 * Where a bay with a roof of its own stands before the house, from one side to the other. The tiles
 * of the house go on under that roof as far as its front wall, so that the valleys are closed.
 */
export type Notch = readonly [from: number, to: number];

/**
 * Tiled roof of a country house: two slopes from a ridge along X, the front one carried out over
 * the veranda, but for a `notch` in it; gables in the colour of the walls; limewashed verges and a
 * ridge beam whose ends turn up.
 */
export function addCountryRoof(
  prop: PropBuilder,
  { width, depth, wallHeight, peak }: CountryHouseFrame,
  wall: string,
  tiles: string,
  notch?: Notch,
): void {
  const slope = Math.atan(ROOF_PITCH);
  const [cos, sin] = [Math.cos(slope), Math.sin(slope)];
  const length = width + OVERHANG.side * 2;
  const half = length / 2;

  const profile = new Shape([
    new Vector2(-depth / 2, 0),
    new Vector2(depth / 2, 0),
    new Vector2(0, peak - wallHeight),
  ]);
  const gables = new ExtrudeGeometry(profile, { depth: width, bevelEnabled: false });
  // Extruded along Z; turn it so the profile spans the depth of the house.
  gables.translate(0, 0, -width / 2).rotateY(Math.PI / 2);
  applyBoxUv(gables, 'plaster');
  prop.shape(gables, wall, { y: wallHeight }, 'plaster');
  for (const end of [-1, 1]) addVent(prop, end * (width / 2 + 0.01), (wallHeight + peak) / 2 - 0.1);

  const runs = [
    [-1, depth / 2 + COUNTRY_HOUSE_VERANDA + OVERHANG.front],
    [1, depth / 2 + OVERHANG.rear],
  ] as const;
  for (const [side, eaves] of runs) {
    /** A strip that lies on the slope, `above` its underside, down it from one run to another. */
    const lie = (strip: BoxGeometry, above: number, x: number, from: number, to: number) =>
      strip
        .rotateX(side * slope)
        .translate(
          x,
          peak - (ROOF_PITCH * (from + to)) / 2 + cos * above,
          side * ((from + to) / 2 + sin * above),
        );
    const lay = (left: number, right: number, from: number, to: number): void => {
      const slab = lie(
        createSlab(right - left, ROOF_THICKNESS, (to - from) / cos),
        ...([ROOF_THICKNESS / 2, (left + right) / 2, from, to] as const),
      );
      applyRidgeUv(slab, 'x');
      prop.shape(age(slab, length, eaves), tiles, {}, 'roof');
      if (to < eaves) return;
      const y = peak - ROOF_PITCH * eaves + 0.05;
      const z = side * eaves;
      const inner = (x: number): number => Math.min(Math.max(x, 0.2 - half), half - 0.2);
      addTileEnds(prop, [inner(left), y, z], [inner(right), y, z]);
    };
    const verge = (end: number, to: number): void => {
      const strip = new BoxGeometry(VERGE.width, VERGE.height, to / cos + 0.04);
      const x = end * (half - VERGE.width / 2 + 0.03);
      prop.shape(lie(strip, ROOF_THICKNESS + VERGE.height / 2, x, 0, to), PALETTE.wallWhite);
    };
    if (!notch || side > 0) {
      lay(-half, half, 0, eaves);
      for (const end of [-1, 1]) verge(end, eaves);
      continue;
    }
    const [from, to] = notch;
    const valley = depth / 2 + COUNTRY_HOUSE_VERANDA - 0.15;
    lay(-half, half, 0, valley);
    if (from > -half + 0.1) lay(-half, from, valley, eaves);
    if (to < half - 0.1) lay(to, half, valley, eaves);
    verge(-1, from > -half + 0.1 ? eaves : valley);
    verge(1, to < half - 0.1 ? eaves : valley);
  }
  addRidgeBeam(prop, length, peak + ROOF_THICKNESS / cos - 0.1);
}

/** A beam of mortar over the ridge, at the height `y`; its ends turn up. */
export function addRidgeBeam(
  prop: PropBuilder,
  length: number,
  y: number,
  mortar: string = PALETTE.wallWhite,
): void {
  // Sunk into the tiles a little, so that no gap shows under its edges.
  const beam = createSlab(length + 0.06, RIDGE_BEAM.height, RIDGE_BEAM.depth);
  beam.translate(0, y + RIDGE_BEAM.height / 2, 0);
  prop.shape(age(beam, length, 1), mortar);
  for (const end of [-1, 1]) {
    const tip = new BoxGeometry(0.42, 0.16, RIDGE_BEAM.depth)
      .rotateZ(end * 0.42)
      .translate(end * (length / 2 - 0.12), y + 0.26, 0);
    prop.shape(tip, mortar);
  }
}

/** Diamond-shaped air vent high in a gable wall. */
function addVent(prop: PropBuilder, x: number, y: number): void {
  for (const [color, size, depth] of [
    [PALETTE.wallWhite, 0.46, 0.04],
    [PALETTE.soil, 0.32, 0.07],
  ] as const) {
    const diamond = new BoxGeometry(depth, size, size).rotateX(Math.PI / 4);
    prop.shape(diamond, color, { x, y });
  }
}

/** Mái ngói hai dốc: a ridge from gable to gable, and the front slope out over the veranda. */
export const gabledRoof: HouseModule = (world, { frame, look }) => {
  world.place({}, (prop) => {
    addCountryRoof(prop, frame, look.wall, look.roof);
  });
};

/** The same with a gap in its eaves where the bay of a house has its own gable. */
export const notchedRoof: HouseModule = (world, { frame, look, side }) => {
  world.place({}, (prop) => {
    const { inner } = bayOf(frame);
    const far = frame.width;
    addCountryRoof(prop, frame, look.wall, look.roof, side > 0 ? [inner, far] : [-far, -inner]);
  });
};
