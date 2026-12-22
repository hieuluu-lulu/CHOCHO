import {
  ExtrudeGeometry,
  LatheGeometry,
  QuadraticBezierCurve3,
  Shape,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { PALETTE } from '../../../data/palette';
import type { UvRect } from '../../assets/signAtlas';
import { applyRidgeUv } from '../surfaces';
import type { Offset, Placer } from '../WorldBuilder';
import { tubeBetween } from './tubes';

/** Height at which wires attach to a pole. */
const WIRE_HEIGHT = 5.75;
const ARM_HALF_WIDTH = 0.6;

export interface PoleOptions extends Offset {
  /** Street lamp on an arm; the angle turns it away from local -Z, like a yaw. */
  readonly lamp?: number;
  /** Public-address loudspeakers (loa phường). */
  readonly speakers?: boolean;
}

/** Concrete utility pole with a crossarm along its local X axis and meter boxes at its foot. */
export function addUtilityPole(scope: Placer, { lamp, speakers, ...origin }: PoleOptions): void {
  scope.place(origin, (prop) => {
    prop.solidCylinder(0.15, 4.5);
    prop.cylinder(PALETTE.concrete, 0.14, 6.4, { topRadius: 0.09, sides: 10 });
    prop.box(PALETTE.gateCharcoal, 1.5, 0.1, 0.1, { y: WIRE_HEIGHT - 0.14 });
    prop.box(PALETTE.gateCharcoal, 1, 0.08, 0.08, { y: WIRE_HEIGHT - 0.7 });
    for (const x of [-ARM_HALF_WIDTH, ARM_HALF_WIDTH]) {
      prop.cylinder(PALETTE.wallWhite, 0.045, 0.14, { x, y: WIRE_HEIGHT - 0.04, sides: 6 });
    }
    // Electricity meters, out of reach.
    prop.box(PALETTE.steel, 0.3, 0.42, 0.16, { y: 2.75, z: -0.2 });
    prop.box(PALETTE.steel, 0.3, 0.42, 0.16, { x: 0.02, y: 3.25, z: -0.2 });

    if (lamp !== undefined) {
      prop.place({ yaw: lamp }, (arm) => {
        arm.shape(tubeBetween([0, 4.9, 0], [0, 5.25, -1.1], 0.035), PALETTE.gateCharcoal);
        arm.box(PALETTE.gateCharcoal, 0.2, 0.08, 0.46, { y: 5.2, z: -1.3 });
        arm.box(PALETTE.wallWhite, 0.15, 0.03, 0.36, { y: 5.17, z: -1.3 });
      });
    }
    if (speakers) {
      for (const side of [-1, 1]) {
        const horn = new LatheGeometry(
          [
            new Vector2(0.04, 0),
            new Vector2(0.07, 0.14),
            new Vector2(0.22, 0.4),
            new Vector2(0.24, 0.42),
          ],
          12,
        ).rotateZ((-side * Math.PI) / 2);
        prop.shape(horn, PALETTE.steel, { x: side * 0.16, y: 4.5 });
      }
    }
  });
}

/** Pair of sagging wires between two pole positions on the ground plane. */
export function addWires(
  scope: Placer,
  from: readonly [x: number, z: number],
  to: readonly [x: number, z: number],
): void {
  const span = Math.hypot(to[0] - from[0], to[1] - from[1]);
  // Unit vector across the span, so the two wires hang side by side.
  const acrossX = -(to[1] - from[1]) / span;
  const acrossZ = (to[0] - from[0]) / span;

  scope.place({}, (wires) => {
    wires.asTrim((prop) => {
      for (const side of [-ARM_HALF_WIDTH, ARM_HALF_WIDTH]) {
        const start = new Vector3(from[0] + acrossX * side, WIRE_HEIGHT, from[1] + acrossZ * side);
        const end = new Vector3(to[0] + acrossX * side, WIRE_HEIGHT, to[1] + acrossZ * side);
        const middle = start.clone().lerp(end, 0.5);
        middle.y -= span * 0.06;
        const curve = new QuadraticBezierCurve3(start, middle, end);
        prop.shape(new TubeGeometry(curve, 10, 0.018, 3), PALETTE.gateCharcoal);
      }
    });
  });
}

/** Neighborhood notice board under a little tiled roof. Its front faces -Z. */
export function addNoticeBoard(
  scope: Placer,
  { notes, ...origin }: Offset & { readonly notes: readonly UvRect[] },
): void {
  scope.place(origin, (prop) => {
    prop.solidBox(2.3, 2.6, 0.22);
    for (const x of [-1.05, 1.05]) prop.box(PALETTE.woodDark, 0.1, 2.3, 0.1, { x }, 'wood');
    prop.box(PALETTE.woodDark, 2.1, 1.2, 0.08, { y: 0.95 }, 'wood');
    prop.box(PALETTE.deepFoliage, 1.94, 1.04, 0.09, { y: 1.03 });

    const profile = new Shape([
      new Vector2(-0.3, 0),
      new Vector2(0.3, 0),
      new Vector2(0.3, 0.05),
      new Vector2(0, 0.26),
      new Vector2(-0.3, 0.05),
    ]);
    const roof = new ExtrudeGeometry(profile, { depth: 2.5, bevelEnabled: false });
    roof.translate(0, 0, -1.25);
    applyRidgeUv(roof, 'z');
    prop.shape(roof, PALETTE.white, { y: 2.3, yaw: Math.PI / 2 }, 'roof');

    notes.forEach((region, index) => {
      const [width, height] = index % 2 === 0 ? [0.34, 0.44] : [0.44, 0.32];
      const x = -0.68 + index * 0.46;
      prop.sign(region, width, height, { x, y: 1.3 + (index % 2) * 0.12, z: -0.05 });
    });
  });
}
