import { BoxGeometry, ExtrudeGeometry, Shape, Vector2 } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyBoxUv, applyRidgeUv } from '../surfaces';
import type { PropBuilder } from '../WorldBuilder';
import { age, createSlab, addTileEnds } from './tiles';
import {
  COUNTRY_HOUSE_VERANDA,
  OVERHANG,
  ROOF_PITCH,
  ROOF_THICKNESS,
  type CountryHouseFrame,
} from './countryHouseFrame';

/** Limewashed strip of mortar that holds down the tiles along a gable edge. */
const VERGE = { width: 0.2, height: 0.08 };
const RIDGE_BEAM = { height: 0.2, depth: 0.32 };

/**
 * Tiled roof of a country house: two slopes from a ridge along X, the front one carried out over
 * the veranda; gables in the colour of the walls; limewashed verges and a ridge beam whose ends
 * turn up.
 */
export function addCountryRoof(
  prop: PropBuilder,
  { width, depth, wallHeight, peak }: CountryHouseFrame,
  wall: string,
  tiles: string,
): void {
  const slope = Math.atan(ROOF_PITCH);
  const [cos, sin] = [Math.cos(slope), Math.sin(slope)];
  const length = width + OVERHANG.side * 2;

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
  for (const [side, run] of runs) {
    const along = run / cos;
    /** The middle of a strip that lies on the slope, `above` its underside. */
    const lie = (strip: BoxGeometry, above: number, x: number): BoxGeometry =>
      strip
        .rotateX(side * slope)
        .translate(x, peak - (ROOF_PITCH * run) / 2 + cos * above, side * (run / 2 + sin * above));

    const slab = lie(createSlab(length, ROOF_THICKNESS, along), ROOF_THICKNESS / 2, 0);
    applyRidgeUv(slab, 'x');
    prop.shape(age(slab, length, run), tiles, {}, 'roof');
    const eave = peak - ROOF_PITCH * run + 0.05;
    addTileEnds(prop, [-length / 2 + 0.2, eave, side * run], [length / 2 - 0.2, eave, side * run]);
    for (const end of [-1, 1]) {
      const verge = new BoxGeometry(VERGE.width, VERGE.height, along + 0.04);
      const x = end * (length / 2 - VERGE.width / 2 + 0.03);
      prop.shape(lie(verge, ROOF_THICKNESS + VERGE.height / 2, x), PALETTE.wallWhite);
    }
  }

  // Sunk into the tiles a little, so that no gap shows under its edges.
  const ridge = peak + ROOF_THICKNESS / cos - 0.1;
  const beam = createSlab(length + 0.06, RIDGE_BEAM.height, RIDGE_BEAM.depth);
  beam.translate(0, ridge + RIDGE_BEAM.height / 2, 0);
  prop.shape(age(beam, length, 1), PALETTE.wallWhite);
  for (const end of [-1, 1]) {
    const tip = new BoxGeometry(0.42, 0.16, RIDGE_BEAM.depth)
      .rotateZ(end * 0.42)
      .translate(end * (length / 2 - 0.12), ridge + 0.26, 0);
    prop.shape(tip, PALETTE.wallWhite);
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
