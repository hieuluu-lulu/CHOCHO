import { ConeGeometry, IcosahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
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

/**
 * White egret ("cò trắng") wading in a paddy, its head towards -Z. Scenery for the fields: it has
 * no collision.
 */
export function addEgret(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const body = faceted(new IcosahedronGeometry(0.17, 0).scale(0.72, 0.78, 1.5));
    prop.shape(body, PALETTE.cloud, { y: 0.56 });
    prop.shape(tube([0, 0.6, -0.18], [0, 0.96, -0.3], 0.04, 5, 0.028), PALETTE.cloud);
    prop.shape(faceted(new IcosahedronGeometry(0.06, 0)), PALETTE.cloud, { y: 0.98, z: -0.33 });
    prop.shape(tube([0, 0.98, -0.36], [0, 0.93, -0.58], 0.02, 4, 0.004), PALETTE.gold);
    for (const side of [-1, 1]) {
      const leg = tube([side * 0.05, 0.48, 0.04], [side * 0.05, 0, 0.07], 0.012, 4);
      prop.shape(leg, PALETTE.gateCharcoal);
    }
  });
}
