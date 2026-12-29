import {
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { tube, type Point } from '../../world/kit/shapes';
import { BICYCLE_SHAPE as SHAPE } from './bicycleShape';

/** The player's own bicycle; that of anybody else is painted over in a colour of its own. */
export const PAINT = PALETTE.accentTurquoise;
const CREAM = '#F4E7C6';
const BRASS = '#E2B23C';
const TYRE = 0.036;
const STAY = 0.045;
const {
  wheelRadius: WHEEL,
  frontHubZ: FRONT,
  rearHubZ: REAR,
  crank: CRANK,
  saddle: SADDLE,
} = SHAPE;

const SEAT_LUG: Point = [0, 0.39, 0.16];
const HEAD_TOP: Point = [0, 0.5, -0.26];
const HEAD_BOTTOM: Point = [0, 0.35, -0.305];

const pipe = (from: Point, to: Point, radius: number, color: string): ColoredPart => ({
  geometry: tube(from, to, radius, 8),
  color,
});

/** A mudguard over the top of a wheel, from `start` to `start + arc` half turns. */
function mudguard(z: number, start: number, arc: number): ColoredPart {
  const guard = new TorusGeometry(WHEEL + 0.03, 0.022, 4, 12, Math.PI * arc)
    .scale(1, 1, 2.2)
    .rotateZ(Math.PI * start)
    .rotateY(Math.PI / 2);
  return { geometry: guard, color: CREAM, y: WHEEL, z };
}

/** The stand it rests on while nobody rides it. */
export function createStandGeometry(): BufferGeometry {
  return mergeColoredParts([pipe([-0.04, 0.2, 0.2], [-0.17, 0.012, 0.27], 0.012, PALETTE.steel)]);
}

/** Everything that does not turn: frame, saddle, rack, rear mudguard and chain guard. */
export function createFrameGeometry(): BufferGeometry {
  const crank: Point = [0, CRANK.y, CRANK.z];
  const parts: ColoredPart[] = [
    pipe(HEAD_BOTTOM, HEAD_TOP, 0.03, PAINT),
    // A low, swooping frame that a child steps through.
    pipe([0, 0.4, -0.29], [0, 0.27, -0.05], 0.027, PAINT),
    pipe([0, 0.27, -0.05], crank, 0.027, PAINT),
    pipe([0, 0.46, -0.275], [0, 0.31, 0.06], 0.02, PAINT),
    pipe(crank, SEAT_LUG, 0.025, PAINT),
    pipe(SEAT_LUG, [0, SADDLE.y - 0.03, SADDLE.z], 0.014, PALETTE.steel),
    {
      geometry: new RoundedBoxGeometry(0.15, 0.055, 0.25, 3, 0.027),
      color: PALETTE.woodDark,
      y: SADDLE.y - 0.0275,
      z: SADDLE.z + 0.01,
    },
    mudguard(REAR, 0.12, 0.8),
    // The rack, on which a friend rides along.
    {
      geometry: new RoundedBoxGeometry(0.15, 0.018, 0.25, 2, 0.009),
      color: PALETTE.steel,
      y: 0.47,
      z: REAR + 0.1,
    },
    // Chain guard, on the right.
    {
      geometry: new RoundedBoxGeometry(0.02, 0.085, REAR - CRANK.z + 0.1, 2, 0.01),
      color: CREAM,
      x: 0.06,
      y: 0.215,
      z: (REAR + CRANK.z) / 2,
    },
  ];
  for (const side of [-1, 1]) {
    const x = side * STAY;
    parts.push(
      pipe([x, CRANK.y, CRANK.z], [x, WHEEL, REAR], 0.014, PAINT),
      pipe([x, 0.39, 0.16], [x, WHEEL, REAR], 0.012, PAINT),
      pipe([x * 1.4, 0.462, REAR + 0.2], [x, WHEEL, REAR], 0.008, PALETTE.steel),
    );
  }
  return mergeColoredParts(parts);
}

/**
 * Everything that turns with the handlebar except the wheel: fork, stem, bar, grips, bell, basket
 * and front mudguard. Its origin is on the ground below the steering axis.
 */
export function createForkGeometry(): BufferGeometry {
  const { grip, steeringZ } = SHAPE;
  const bar: Point = [0, 0.615, -0.215];
  const parts: ColoredPart[] = [
    pipe(HEAD_TOP, bar, 0.016, PALETTE.steel),
    pipe([-0.14, bar[1], bar[2]], [0.14, bar[1], bar[2]], 0.015, PALETTE.steel),
    mudguard(FRONT, 0.22, 0.62),
    {
      // The bell, on the right, where the thumb is.
      geometry: new SphereGeometry(0.034, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
      color: BRASS,
      x: 0.085,
      y: bar[1] + 0.012,
      z: bar[2],
    },
    {
      // A wicker basket in front of the bar.
      geometry: new CylinderGeometry(0.15, 0.115, 0.15, 14, 1, true),
      color: PALETTE.wood,
      y: 0.53,
      z: -0.395,
    },
    {
      geometry: new CylinderGeometry(0.115, 0.115, 0.012, 14),
      color: PALETTE.woodDark,
      y: 0.461,
      z: -0.395,
    },
    {
      geometry: new TorusGeometry(0.15, 0.013, 6, 18).rotateX(Math.PI / 2),
      color: PALETTE.woodDark,
      y: 0.605,
      z: -0.395,
    },
    pipe([0, 0.56, -0.27], [0, 0.56, -0.3], 0.012, PALETTE.steel),
  ];
  for (const side of [-1, 1]) {
    const x = side * STAY;
    parts.push(
      pipe([x, 0.35, -0.305], [x, WHEEL, FRONT], 0.015, PAINT),
      // The bar sweeps up and back to the grips.
      pipe(
        [side * 0.14, bar[1], bar[2]],
        [side * grip.x, grip.y, grip.z + 0.04],
        0.015,
        PALETTE.steel,
      ),
      {
        geometry: tube(
          [side * grip.x, grip.y, grip.z + 0.045],
          [side * grip.x, grip.y, grip.z - 0.045],
          0.022,
          8,
        ),
        color: PALETTE.rubber,
      },
    );
  }
  const geometry = mergeColoredParts(parts);
  return geometry.translate(0, 0, -steeringZ);
}

/** A wheel around its axle: a fat tyre with a pale wall, a rim, six spokes and a hub. */
export function createWheelGeometry(): BufferGeometry {
  const upright = (part: BufferGeometry): BufferGeometry => part.rotateY(Math.PI / 2);
  const parts: ColoredPart[] = [
    {
      geometry: upright(new TorusGeometry(WHEEL - TYRE, TYRE, 8, 22)),
      color: PALETTE.rubber,
    },
    {
      geometry: upright(new TorusGeometry(WHEEL - TYRE * 1.9, 0.014, 5, 22).scale(1, 1, 2.6)),
      color: CREAM,
    },
    {
      geometry: new CylinderGeometry(0.026, 0.026, 0.085, 8).rotateZ(Math.PI / 2),
      color: PALETTE.steel,
    },
  ];
  for (const turn of [0, 1, 2]) {
    parts.push({
      geometry: new RoundedBoxGeometry(0.012, (WHEEL - TYRE * 1.8) * 2, 0.014, 1, 0.005).rotateX(
        (turn * Math.PI) / 3,
      ),
      color: PALETTE.steel,
    });
  }
  return mergeColoredParts(parts);
}

/** Cranks and pedals around their axle; the right pedal is at the top. */
export function createCrankGeometry(): BufferGeometry {
  const { length } = CRANK;
  const { pedalX } = SHAPE;
  const parts: ColoredPart[] = [
    {
      geometry: new CylinderGeometry(0.014, 0.014, 0.17, 8).rotateZ(Math.PI / 2),
      color: PALETTE.steel,
    },
    {
      // Chain wheel.
      geometry: new CylinderGeometry(0.058, 0.058, 0.01, 14).rotateZ(Math.PI / 2),
      color: PALETTE.steel,
      x: 0.048,
    },
  ];
  for (const side of [-1, 1]) {
    // Right up, left down.
    const y = side * length;
    parts.push(pipe([side * 0.075, 0, 0], [side * 0.075, y, 0], 0.011, PALETTE.steel), {
      geometry: new RoundedBoxGeometry(0.085, 0.022, 0.075, 2, 0.01),
      color: PALETTE.rubber,
      x: side * pedalX,
      y,
    });
  }
  return mergeColoredParts(parts);
}

/** How far apart two tones may be that were meant to be the same. */
const SAME = 1e-3;

/** Which corners of a geometry are painted, 1 or 0, and not steel, rubber or wicker. */
export function paintedCorners(geometry: BufferGeometry): Float32BufferAttribute {
  const colors = geometry.getAttribute('color');
  const { r, g, b } = new Color(PAINT);
  const painted = new Float32Array(colors.count);
  for (let corner = 0; corner < colors.count; corner += 1) {
    const [red, green, blue] = [colors.getX(corner), colors.getY(corner), colors.getZ(corner)];
    const off = Math.abs(red - r) + Math.abs(green - g) + Math.abs(blue - b);
    painted[corner] = off < SAME ? 1 : 0;
  }
  return new Float32BufferAttribute(painted, 1);
}

/** Three little arcs that fly off a bell being rung. */
export function createRingingGeometry(): BufferGeometry {
  return mergeColoredParts(
    [0.07, 0.115, 0.16].map((radius) => ({
      geometry: new TorusGeometry(radius, 0.011, 5, 10, Math.PI * 0.55).rotateZ(Math.PI * 0.225),
      color: BRASS,
    })),
  );
}
