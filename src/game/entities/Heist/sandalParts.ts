import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';

/**
 * What sandals are made of, for a foot of the figures: short and broad. They lie flat, the sole on
 * the ground, with the toes towards -Z. `side` is -1 for the left foot and 1 for the right one.
 */
export type Side = -1 | 1;
type Point = readonly [x: number, y: number, z: number];

/** From the heel over the inside of the foot round to the heel again; with bites taken out of it. */
function outline(side: Side, inset: number, gnawed: boolean): Shape {
  const at = (x: number, y: number): [number, number] => [x * side * -inset, y * inset];
  const shape = new Shape();
  shape.moveTo(...at(-0.052, -0.115));
  shape.bezierCurveTo(...at(-0.064, -0.06), ...at(-0.052, -0.01), ...at(-0.066, 0.05));
  shape.bezierCurveTo(...at(-0.08, 0.115), ...at(-0.02, 0.146), ...at(0.022, 0.136));
  shape.bezierCurveTo(...at(0.082, 0.112), ...at(0.082, 0.05), ...at(0.064, 0));
  if (gnawed) {
    // Two bites on the outside, and one out of the heel.
    shape.quadraticCurveTo(...at(0.03, -0.02), ...at(0.058, -0.045));
    shape.quadraticCurveTo(...at(0.022, -0.062), ...at(0.056, -0.09));
    shape.bezierCurveTo(...at(0.052, -0.13), ...at(0.02, -0.14), ...at(0.008, -0.126));
    shape.quadraticCurveTo(...at(-0.012, -0.096), ...at(-0.028, -0.132));
    shape.quadraticCurveTo(...at(-0.05, -0.132), ...at(-0.052, -0.115));
  } else {
    shape.bezierCurveTo(...at(0.05, -0.043), ...at(0.064, -0.077), ...at(0.052, -0.115));
    shape.bezierCurveTo(...at(0.034, -0.148), ...at(-0.034, -0.148), ...at(-0.052, -0.115));
  }
  return shape;
}

export interface SoleShape {
  readonly side: Side;
  readonly thick: number;
  readonly color: string;
  /** What the foot stands on: it is of another colour, and does not reach the edge. */
  readonly bed: string;
  readonly gnawed?: boolean;
}

/** The sole, lying on the ground. */
export function sole({ side, thick, color, bed, gnawed = false }: SoleShape): ColoredPart[] {
  const bevel = 0.005;
  const slab = new ExtrudeGeometry(outline(side, 0.95, gnawed), {
    ...{ depth: thick - bevel * 2, curveSegments: 5 },
    ...{ bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 },
  }).translate(0, 0, bevel);
  const top = new ShapeGeometry(outline(side, 0.86, gnawed), 5).translate(0, 0, thick + 0.001);
  return [
    { geometry: slab.rotateX(-Math.PI / 2), color },
    { geometry: top.rotateX(-Math.PI / 2), color: bed },
  ];
}

/**
 * A flat strap along a line, `width` wide and always with its flat side away from the foot, whose
 * middle is on `level` meters.
 */
export function strap(points: readonly Point[], width: number, level = 0.01): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
  const steps = Math.max(points.length * 3, 6);
  const [here, along, out, aside] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const rings: Vector3[][] = [];
  for (let step = 0; step <= steps; step += 1) {
    curve.getPoint(step / steps, here);
    curve.getTangent(step / steps, along);
    out.set(here.x, here.y - level, 0);
    if (out.lengthSq() < 1e-8) out.set(0, 1, 0);
    out.addScaledVector(along, -out.dot(along)).normalize();
    aside.crossVectors(along, out).normalize();
    rings.push(
      (
        [
          [-1, 1],
          [1, 1],
          [1, -1],
          [-1, -1],
        ] as const
      ).map(([a, o]) =>
        here
          .clone()
          .addScaledVector(aside, (a * width) / 2)
          .addScaledVector(out, o * 0.0045),
      ),
    );
  }
  const corners: number[] = [];
  const quad = (one: Vector3, two: Vector3, three: Vector3, four: Vector3): void => {
    for (const { x, y, z } of [one, two, three, one, three, four]) corners.push(x, y, z);
  };
  for (let step = 0; step < steps; step += 1) {
    const [near, next] = [rings[step] ?? [], rings[step + 1] ?? []];
    for (let edge = 0; edge < 4; edge += 1) {
      const [a, b, c, d] = [near[edge], near[(edge + 1) % 4], next[(edge + 1) % 4], next[edge]];
      if (a && b && c && d) quad(a, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A round one, as flip-flops have it. */
export const cord = (points: readonly Point[], radius: number): BufferGeometry =>
  new TubeGeometry(
    new CatmullRomCurve3(points.map((point) => new Vector3(...point))),
    points.length * 3,
    radius,
    6,
  );

/** Dép tổ ong: one broad band over the toes, full of holes. */
export function honeycombBand(level: number, color: string, holes: string): ColoredPart[] {
  const [wide, high] = [0.07, 0.078];
  const arch: Point[] = Array.from({ length: 7 }, (_, at) => {
    const angle = (at / 6) * Math.PI;
    return [Math.cos(angle) * wide, level + Math.sin(angle) * high, -0.052];
  });
  const parts: ColoredPart[] = [{ geometry: strap(arch, 0.1, level), color }];
  for (const [row, z] of [-0.085, -0.052, -0.019].entries())
    for (const angle of row === 1 ? [0.5, 1.05, 1.57, 2.09, 2.64] : [0.78, 1.31, 1.83, 2.36]) {
      const hole = new CircleGeometry(0.0105, 6)
        .rotateX(-Math.PI / 2)
        .rotateZ(angle - Math.PI / 2)
        .translate(Math.cos(angle) * (wide + 0.006), level + Math.sin(angle) * (high + 0.0065), z);
      parts.push({ geometry: hole, color: holes });
    }
  return parts;
}

/** Dép lào: from between the toes to either side. With `torn` one end of it sticks up in the air. */
export function thong(side: Side, level: number, color: string, torn = false): ColoredPart[] {
  const post = side * -0.018;
  const toe: Point = [post, level + 0.03, -0.088];
  const to = (x: number): Point[] => [
    toe,
    [x * 0.5, level + 0.06, -0.055],
    [x * 0.92, level + 0.045, -0.01],
    [x, level - 0.004, 0.03],
  ];
  const loose: Point[] = [
    toe,
    [side * 0.042, level + 0.058, -0.05],
    [side * 0.082, level + 0.07, -0.02],
    [side * 0.098, level + 0.112, 0.01],
    [side * 0.072, level + 0.138, 0.016],
  ];
  return [
    { geometry: cord([[post, level - 0.004, -0.09], toe], 0.007), color },
    { geometry: cord(to(side * -0.064), 0.0095), color },
    { geometry: cord(torn ? loose : to(side * 0.064), torn ? 0.0085 : 0.0095), color },
  ];
}

/** Over the forefoot from one side to the other, between two places along the foot. */
export const over = (level: number, from: number, to: number, high = 0.078): Point[] => [
  [-0.066, level - 0.004, from],
  [-0.05, level + high * 0.72, from + (to - from) * 0.22],
  [0, level + high, (from + to) / 2],
  [0.05, level + high * 0.72, from + (to - from) * 0.78],
  [0.066, level - 0.004, to],
];

/** Round the heel, and the buckle on the outside of it. */
export function heelStrap(side: Side, level: number, color: string, buckle: string): ColoredPart[] {
  return [
    {
      geometry: strap(
        [
          [-0.056, level, 0.03],
          [-0.062, level + 0.05, 0.07],
          [-0.04, level + 0.072, 0.115],
          [0, level + 0.078, 0.13],
          [0.04, level + 0.072, 0.115],
          [0.062, level + 0.05, 0.07],
          [0.056, level, 0.03],
        ],
        0.02,
        level + 0.05,
      ),
      color,
    },
    {
      geometry: new BoxGeometry(0.01, 0.03, 0.026).rotateX(-0.7),
      color: buckle,
      x: side * 0.068,
      y: level + 0.045,
      z: 0.06,
    },
  ];
}

/** Guốc: wood, high under the heel, and the ground can be seen under the middle of it. */
export function clog(side: Side, wood: string, bed: string): ColoredPart[] {
  const board = sole({ side, thick: 0.024, color: wood, bed });
  for (const { geometry } of board) geometry.rotateX(0.13).translate(0, 0.033, 0);
  return [
    ...board,
    {
      geometry: new CylinderGeometry(0.05, 0.04, 0.05, 10).scale(1, 1, 0.8),
      ...{ color: wood, y: 0.025, z: 0.085 },
    },
    {
      geometry: new CylinderGeometry(0.056, 0.05, 0.022, 10).scale(1, 1, 0.7),
      ...{ color: wood, y: 0.011, z: -0.06 },
    },
  ];
}

/** A flower with a yellow heart, as large as `size`, lying flat; `y` over the ground. */
export function flower(color: string, size: number, y: number, z: number): ColoredPart[] {
  const petals = Array.from({ length: 5 }, (_, at) => {
    const angle = (at / 5) * Math.PI * 2;
    return {
      geometry: new SphereGeometry(size * 0.42, 7, 5).scale(1, 0.4, 1),
      ...{ color, x: Math.sin(angle) * size * 0.48, y, z: z + Math.cos(angle) * size * 0.48 },
    };
  });
  const heart = new SphereGeometry(size * 0.28, 7, 5).scale(1, 0.7, 1);
  return [...petals, { geometry: heart, color: '#F6C945', y: y + size * 0.12, z }];
}
