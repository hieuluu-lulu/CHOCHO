import {
  CylinderGeometry,
  QuadraticBezierCurve3,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { tube } from './shapes';

/** Height at which wires attach to a pole. */
export const WIRE_HEIGHT = 5.75;
export const UTILITY_POLE_RADIUS = 0.14;
const ARM_HALF_WIDTH = 0.6;
/** The street lamp on a pole: how high it hangs, how far out, and how wide it throws its light. */
const STREET_LAMP = { height: 4.1, reach: 1.05, light: 4 } as const;

/**
 * Concrete utility pole with a crossarm along its local X axis. One with a `lamp` carries a street
 * lamp that hangs out in that direction, a yaw in the coordinates of the pole.
 */
export function addUtilityPole(
  world: WorldBuilder,
  { solid, lamp, ...origin }: Offset & { readonly solid: boolean; readonly lamp?: number },
): void {
  world.place(origin, (prop) => {
    if (solid) prop.solidCylinder(UTILITY_POLE_RADIUS, 4.5);
    prop.cylinder(PALETTE.concrete, UTILITY_POLE_RADIUS, 6.4, { topRadius: 0.09, sides: 8 });
    prop.box(PALETTE.gateCharcoal, 1.5, 0.1, 0.1, { y: WIRE_HEIGHT - 0.14 });
    prop.box(PALETTE.gateCharcoal, 1, 0.08, 0.08, { y: WIRE_HEIGHT - 0.7 });
    for (const x of [-ARM_HALF_WIDTH, ARM_HALF_WIDTH]) {
      prop.cylinder(PALETTE.wallWhite, 0.045, 0.14, { x, y: WIRE_HEIGHT - 0.04, sides: 6 });
    }
    if (lamp !== undefined) addStreetLamp(prop, lamp);
  });
}

/** A bent pipe with an enamel shade over a bulb. */
function addStreetLamp(prop: PropBuilder, yaw: number): void {
  const { height, reach, light } = STREET_LAMP;
  const at = { x: -Math.sin(yaw) * reach, z: -Math.cos(yaw) * reach };
  prop.shape(
    tube([0, height - 0.15, 0], [at.x, height + 0.2, at.z], 0.022, 5),
    PALETTE.gateCharcoal,
  );
  prop.shape(new CylinderGeometry(0.05, 0.27, 0.15, 10, 1), PALETTE.turquoiseDeep, {
    ...at,
    y: height + 0.13,
  });
  prop.shape(new SphereGeometry(0.07, 8, 6), '#FFF1C4', { ...at, y: height + 0.04 });
  prop.glow({ ...at, y: height });
  prop.pool(light, at);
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
