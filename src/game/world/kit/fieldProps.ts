import { ConeGeometry, CylinderGeometry, IcosahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { faceted, tube } from './shapes';

/**
 * Scarecrow ("bù nhìn") for a paddy: a bamboo cross in an old shirt, with a straw head under a
 * conical hat. Scenery for the fields: it has no collision.
 */
export function addScarecrow(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.shape(tube([0, 0, 0], [0, 1.78, 0], 0.035, 5), PALETTE.bambooOld);
    prop.shape(tube([-0.8, 1.3, 0], [0.8, 1.3, 0], 0.03, 5), PALETTE.bambooOld);
    prop.box(PALETTE.sheetBlue, 0.52, 0.64, 0.14, { y: 0.72 });
    for (const side of [-1, 1]) {
      prop.box(PALETTE.sheetBlue, 0.46, 0.17, 0.13, { x: side * 0.48, y: 1.2 });
      const hand = new ConeGeometry(0.07, 0.22, 5).rotateZ((side * Math.PI) / 2);
      prop.shape(hand, PALETTE.straw, { x: side * 0.82, y: 1.3 });
    }
    prop.shape(faceted(new IcosahedronGeometry(0.15, 0)), PALETTE.straw, { y: 1.5 });
    prop.shape(new ConeGeometry(0.36, 0.2, 8), PALETTE.sunlitCream, { y: 1.72 });
  });
}

/** A sheaf of cut rice, held before the chest or laid on the ground. */
export function sheaf(y: number, z: number): ColoredPart[] {
  const parts: ColoredPart[] = [
    { geometry: tube([-0.36, y, z], [0.1, y + 0.02, z], 0.085, 7, 0.06), color: PALETTE.straw },
    {
      geometry: new CylinderGeometry(0.075, 0.075, 0.03, 7).rotateZ(Math.PI / 2),
      color: PALETTE.strawShade,
      x: -0.02,
      y: y + 0.015,
      z,
    },
  ];
  for (const turn of [-0.5, 0, 0.5])
    parts.push({
      geometry: new ConeGeometry(0.075, 0.34, 5).rotateZ(-Math.PI / 2 - turn * 0.5),
      color: PALETTE.riceGold,
      x: 0.25,
      y: y + turn * 0.12,
      z,
    });
  return parts;
}

/** Sheaves left lying on the stubble, waiting to be carried home. */
export function addSheaves(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    for (const { geometry, color, x = 0, y = 0, z = 0 } of sheaf(0.1, 0))
      prop.shape(geometry, color, { x, y, z });
    for (const { geometry, color, x = 0, y = 0, z = 0 } of sheaf(0.1, 0.22))
      prop.shape(geometry, color, { x: x + 0.08, y, z });
  });
}
