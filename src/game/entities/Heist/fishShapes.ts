import {
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';

const FISH = {
  skin: '#C98B3C',
  flesh: '#E9BC6B',
  edge: '#8A5220',
  eye: '#2A1A12',
  bone: '#F3E7CC',
} as const;
/** From the mouth to the fork of the tail, in meters: a dog has to see it from afar. */
export const FISH_LENGTH = 0.36;
export const ROD = { length: 1.02, butt: 0.16 } as const;

/** The outline of a fish that hangs by its mouth, which is at the origin. */
function fishShape(): Shape {
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.03, -0.012, 0.062, -0.06, 0.068, -0.11);
  shape.bezierCurveTo(0.07, -0.17, 0.034, -0.24, 0.016, -0.272);
  shape.quadraticCurveTo(0.05, -0.318, 0.064, -FISH_LENGTH);
  shape.quadraticCurveTo(0.02, -0.334, 0, -0.316);
  shape.quadraticCurveTo(-0.02, -0.334, -0.064, -FISH_LENGTH);
  shape.quadraticCurveTo(-0.05, -0.318, -0.016, -0.272);
  shape.bezierCurveTo(-0.034, -0.24, -0.07, -0.17, -0.068, -0.11);
  shape.bezierCurveTo(-0.062, -0.06, -0.03, -0.012, 0, 0);
  return shape;
}

/** Cá khô: split, salted and dried in the sun, golden, hanging by its mouth. */
export function createDriedFish(): BufferGeometry {
  const slab = (depth: number, size: number): BufferGeometry =>
    new ExtrudeGeometry(fishShape(), {
      ...{ depth, curveSegments: 5, bevelThickness: 0.007, bevelSize: 0.005, bevelSegments: 1 },
    })
      .translate(0, 0.16, -depth / 2)
      .scale(size, size, 1)
      .translate(0, -0.16, 0);
  const parts: ColoredPart[] = [
    { geometry: slab(0.016, 1), color: FISH.skin },
    // Opened along the belly: paler inside, on both faces.
    { geometry: slab(0.024, 0.74), color: FISH.flesh },
  ];
  for (const face of [-1, 1] as const) {
    // Cuts across it, so that the salt gets in; the gills; and an eye.
    for (const [y, half] of [
      [-0.105, 0.04],
      [-0.145, 0.042],
      [-0.185, 0.034],
      [-0.222, 0.022],
    ] as const)
      parts.push({
        geometry: tube(
          [-half, y - 0.012, face * 0.0185],
          [half, y + 0.012, face * 0.0185],
          0.0042,
          4,
        ),
        color: FISH.edge,
      });
    parts.push(
      {
        geometry: new TubeGeometry(
          new CatmullRomCurve3([
            new Vector3(-0.046, -0.062, face * 0.017),
            new Vector3(0, -0.084, face * 0.021),
            new Vector3(0.046, -0.062, face * 0.017),
          ]),
          ...([6, 0.005, 4] as const),
        ),
        color: FISH.edge,
      },
      {
        geometry: new SphereGeometry(0.0105, 7, 5),
        color: FISH.eye,
        x: 0.022,
        y: -0.044,
        z: face * 0.016,
      },
      {
        geometry: new SphereGeometry(0.0105, 7, 5),
        color: FISH.eye,
        x: -0.022,
        y: -0.044,
        z: face * 0.016,
      },
    );
  }
  for (const side of [-1, 1] as const)
    parts.push({
      geometry: new ConeGeometry(0.018, 0.055, 4)
        .scale(1, 1, 0.35)
        .rotateZ(side * -2.3)
        .translate(side * 0.082, -0.128, 0),
      color: FISH.edge,
    });
  return mergeColoredParts(parts);
}

/** All that the dogs leave of it. */
export function createFishBones(): BufferGeometry {
  const parts: ColoredPart[] = [
    { geometry: tube([0, -0.05, 0], [0, -0.3, 0], 0.007, 5), color: FISH.bone },
    {
      geometry: new ConeGeometry(0.036, 0.075, 6).scale(1, 1, 0.5).translate(0, -0.035, 0),
      color: FISH.bone,
    },
    { geometry: new SphereGeometry(0.009, 6, 5), color: FISH.eye, x: 0.012, y: -0.045, z: 0.014 },
    { geometry: tube([0, -0.292, 0], [0.045, -0.35, 0], 0.008, 4), color: FISH.bone },
    { geometry: tube([0, -0.292, 0], [-0.045, -0.35, 0], 0.008, 4), color: FISH.bone },
  ];
  [0.05, 0.056, 0.05, 0.038, 0.026].forEach((half, index) => {
    const y = -0.095 - index * 0.036;
    for (const side of [-1, 1] as const)
      parts.push({
        geometry: tube([0, y, 0], [side * half, y - 0.022, 0], 0.005, 4),
        color: FISH.bone,
      });
  });
  return mergeColoredParts(parts);
}

/** A thin cane of bamboo, from the fist upwards, with its knots; a little of it sticks out below. */
export function createRod(): BufferGeometry {
  const { length, butt } = ROD;
  const parts: ColoredPart[] = [
    { geometry: tube([0, -butt, 0], [0, length, 0], 0.017, 6, 0.0075), color: '#C9A24E' },
    { geometry: new SphereGeometry(0.018, 6, 4), color: '#A97F36', y: -butt },
    { geometry: new SphereGeometry(0.011, 6, 4), color: '#A97F36', y: length },
  ];
  for (const y of [0.2, 0.44, 0.66, 0.85])
    parts.push({
      geometry: new CylinderGeometry(0.0165 - y * 0.007, 0.0165 - y * 0.007, 0.014, 6),
      ...{ color: '#8F6B2C', y },
    });
  return mergeColoredParts(parts);
}

/** One meter of string, straight down: it is drawn as long as it is. */
export function createString(): BufferGeometry {
  return mergeColoredParts([
    { geometry: tube([0, 0, 0], [0, -1, 0], 0.0048, 4), color: '#F2E8D2' },
  ]);
}

/** An old branch to lean on, a little crooked, from the ground upwards. */
export function createStick(height: number): BufferGeometry {
  const way = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(0.014, height * 0.36, 0.008),
    new Vector3(-0.01, height * 0.72, -0.006),
    new Vector3(0.012, height, 0.004),
  ]);
  return mergeColoredParts([
    { geometry: new TubeGeometry(way, 9, 0.02, 6), color: '#8A6238' },
    { geometry: new SphereGeometry(0.03, 7, 5), color: '#6E4B28', x: 0.012, y: height, z: 0.004 },
    {
      geometry: tube([0.012, height * 0.5, 0], [0.055, height * 0.57, 0.01], 0.011, 5, 0.006),
      color: '#8A6238',
    },
  ]);
}

/** Two fingers, for the mouth of a child that whistles; along -Y from the fist. */
export function createTwoFingers(skin: string): BufferGeometry {
  return mergeColoredParts(
    ([-1, 1] as const).map((side) => ({
      geometry: tube([side * 0.016, 0, 0], [side * 0.022, -0.15, 0], 0.017, 6, 0.014),
      color: skin,
    })),
  );
}
