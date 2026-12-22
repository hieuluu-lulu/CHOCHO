import { BoxGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { UvRect } from '../../assets/signAtlas';
import { applyBoxUv } from '../surfaces';
import type { Offset, Placer } from '../WorldBuilder';
import { tubeBetween, type Point3 } from './tubes';

const WHEEL = 0.33;
const REAR: Point3 = [0, WHEEL, 0.52];
const FRONT: Point3 = [0, WHEEL, -0.56];
const BRACKET: Point3 = [0, 0.3, 0.06];
const SEAT: Point3 = [0, 0.8, 0.24];
const HEAD_TOP: Point3 = [0, 0.86, -0.42];
const HEAD_BOTTOM: Point3 = [0, 0.62, -0.46];
/** Resting on its kickstand, the bike leans a little to its left. */
const LEAN = 0.1;

/** City bicycle with a basket and a rack, parked on its stand. Its front points to -Z. */
export function addBicycle(scope: Placer, { color, ...origin }: Offset & { color: string }): void {
  const parts: [BufferGeometry, string][] = [];
  const frame = (from: Point3, to: Point3, radius = 0.017): void => {
    parts.push([tubeBetween(from, to, radius), color]);
  };
  const steel = (from: Point3, to: Point3, radius = 0.012): void => {
    parts.push([tubeBetween(from, to, radius), PALETTE.steel]);
  };

  for (const axle of [REAR, FRONT]) {
    const tire = new TorusGeometry(WHEEL - 0.026, 0.026, 5, 14).rotateY(Math.PI / 2);
    parts.push([tire.translate(...axle), PALETTE.tire]);
    for (let spoke = 0; spoke < 3; spoke += 1) {
      const bar = new BoxGeometry(0.008, (WHEEL - 0.05) * 2, 0.008).rotateX((spoke * Math.PI) / 3);
      parts.push([bar.translate(...axle), PALETTE.steel]);
    }
    // Mudguard over the top of the wheel.
    const guard = new TorusGeometry(WHEEL + 0.03, 0.014, 3, 8, Math.PI * 0.8)
      .rotateZ(Math.PI * 0.1)
      .rotateY(Math.PI / 2);
    parts.push([guard.translate(...axle), color]);
  }

  frame(BRACKET, SEAT);
  frame(SEAT, HEAD_TOP);
  frame(HEAD_BOTTOM, BRACKET);
  frame(REAR, BRACKET, 0.013);
  frame(REAR, [0, 0.74, 0.22], 0.013);
  frame(HEAD_TOP, HEAD_BOTTOM, 0.022);
  frame(HEAD_BOTTOM, FRONT, 0.015);
  steel(SEAT, [0, 0.92, 0.27]);
  steel(HEAD_TOP, [0, 1.02, -0.4]);
  steel([-0.27, 1.02, -0.4], [0.27, 1.02, -0.4]);
  steel([0, 0.7, 0.4], [0, 0.7, 0.76]);
  steel(REAR, [0, 0.7, 0.72], 0.008);
  steel([-0.04, 0.3, 0.3], [-0.2, 0, 0.36], 0.01);
  for (const side of [-1, 1]) {
    parts.push([
      tubeBetween([side * 0.2, 1.02, -0.4], [side * 0.29, 1.02, -0.4], 0.02),
      PALETTE.tire,
    ]);
    steel([side * 0.07, 0.3, 0.06], [side * 0.07, 0.3 - side * 0.15, 0.06 + side * 0.06], 0.01);
  }
  parts.push([new BoxGeometry(0.15, 0.05, 0.27).translate(0, 0.94, 0.28), PALETTE.woodDark]);
  parts.push([new BoxGeometry(0.02, 0.07, 0.42).translate(0.05, 0.33, 0.3), color]);
  // Wire basket in front of the handlebar.
  for (const [width, height, depth, x, y, z] of [
    [0.3, 0.012, 0.22, 0, 0.74, -0.66],
    [0.3, 0.18, 0.012, 0, 0.83, -0.77],
    [0.3, 0.18, 0.012, 0, 0.83, -0.55],
    [0.012, 0.18, 0.22, -0.15, 0.83, -0.66],
    [0.012, 0.18, 0.22, 0.15, 0.83, -0.66],
  ] as const) {
    parts.push([new BoxGeometry(width, height, depth).translate(x, y, z), PALETTE.concrete]);
  }

  scope.place(origin, (prop) => {
    prop.solidBox(0.6, 1.05, 1.78, { x: -0.04, z: -0.02 });
    for (const [geometry, tone] of parts) prop.shape(geometry.rotateZ(LEAN), tone);
  });
}

/**
 * Open shed with a corrugated roof for parking bicycles. Its open side faces -Z; the roof is too
 * high to jump onto.
 */
export function addBikeShed(
  scope: Placer,
  { width, sign, ...origin }: Offset & { readonly width: number; readonly sign: UvRect },
): void {
  const depth = 2.2;
  scope.place(origin, (prop) => {
    for (const x of [-width / 2 + 0.08, width / 2 - 0.08]) {
      for (const z of [-depth / 2 + 0.08, depth / 2 - 0.08]) {
        prop.solidCylinder(0.07, 2.5, { x, z });
        prop.cylinder(PALETTE.gateCharcoal, 0.045, 2.5, { x, z, sides: 8 });
      }
    }
    prop.solidBox(width + 0.4, 0.12, depth + 0.5, { y: 2.46 });
    const roof = new BoxGeometry(width + 0.4, 0.05, depth + 0.5);
    applyBoxUv(roof, 'metal');
    prop.shape(roof.rotateX(-0.08), PALETTE.wallBlue, { y: 2.55 }, 'metal');
    prop.box(PALETTE.gateCharcoal, width, 0.06, 0.06, { y: 2.42, z: -depth / 2 + 0.08 });
    // Rail to lean the bikes against.
    prop.solidBox(width - 0.3, 0.5, 0.08, { z: depth / 2 - 0.25 });
    prop.box(PALETTE.steel, width - 0.3, 0.05, 0.05, { y: 0.45, z: depth / 2 - 0.25 });
    for (const x of [-width / 2 + 0.3, 0, width / 2 - 0.3]) {
      prop.box(PALETTE.steel, 0.05, 0.45, 0.05, { x, z: depth / 2 - 0.25 });
    }
    prop.box(PALETTE.woodDark, 1.52, 0.52, 0.04, { y: 2.6, z: -depth / 2 - 0.2 });
    prop.sign(sign, 1.4, 0.4, { y: 2.66, z: -depth / 2 - 0.23 });
  });
}
