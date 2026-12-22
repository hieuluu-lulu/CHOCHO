import { QuadraticBezierCurve3, TubeGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';

/** Height at which wires attach to a pole. */
export const WIRE_HEIGHT = 5.75;
const ARM_HALF_WIDTH = 0.6;

/** Concrete utility pole with a crossarm along its local X axis. */
export function addUtilityPole(
  world: WorldBuilder,
  { solid, ...origin }: Offset & { readonly solid: boolean },
): void {
  world.place(origin, (prop) => {
    if (solid) prop.solidCylinder(0.14, 4.5);
    prop.cylinder(PALETTE.concrete, 0.14, 6.4, { topRadius: 0.09, sides: 8 });
    prop.box(PALETTE.gateCharcoal, 1.5, 0.1, 0.1, { y: WIRE_HEIGHT - 0.14 });
    prop.box(PALETTE.gateCharcoal, 1, 0.08, 0.08, { y: WIRE_HEIGHT - 0.7 });
    for (const x of [-ARM_HALF_WIDTH, ARM_HALF_WIDTH]) {
      prop.cylinder(PALETTE.wallWhite, 0.045, 0.14, { x, y: WIRE_HEIGHT - 0.04, sides: 6 });
    }
  });
}

/** Pair of sagging wires between two pole positions on the ground plane. */
export function addWires(
  world: WorldBuilder,
  from: readonly [x: number, z: number],
  to: readonly [x: number, z: number],
): void {
  const span = Math.hypot(to[0] - from[0], to[1] - from[1]);
  // Unit vector across the span, so the two wires hang side by side.
  const acrossX = -(to[1] - from[1]) / span;
  const acrossZ = (to[0] - from[0]) / span;

  world.place({}, (prop) => {
    for (const side of [-ARM_HALF_WIDTH, ARM_HALF_WIDTH]) {
      const start = new Vector3(from[0] + acrossX * side, WIRE_HEIGHT, from[1] + acrossZ * side);
      const end = new Vector3(to[0] + acrossX * side, WIRE_HEIGHT, to[1] + acrossZ * side);
      const middle = start.clone().lerp(end, 0.5);
      middle.y -= span * 0.09;
      const curve = new QuadraticBezierCurve3(start, middle, end);
      prop.shape(new TubeGeometry(curve, 10, 0.018, 3), PALETTE.gateCharcoal);
    }
  });
}

/** How far the middle of a laundry line hangs below its ends, at most. */
