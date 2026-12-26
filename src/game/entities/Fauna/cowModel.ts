import { Color, TorusGeometry, type BufferGeometry, type Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Point } from '../../world/kit/shapes';
import { between, dyed } from '../coat';
import {
  ball,
  COVER,
  limb,
  pelts,
  smoothHull,
  smoothLimb,
  type AnimalPart,
  type Pelt,
  type Section,
} from './animalShapes';
import { grazerEye } from './grazerEye';

const { cow: HIDE, cowShade: SHADE, cowPale: PALE } = PALETTE;
const [shade, pale] = [new Color(SHADE), new Color(PALE)];
const HOOF = '#4A3C34';
/** Height of the hips and shoulders, and how far down the knee is from there. */
const HIP = 0.88;
const KNEE = 0.42;
const FORE: readonly Point[] = [
  [-0.19, HIP, -0.5],
  [0.19, HIP, -0.5],
];
const HIND: readonly Point[] = [
  [0.21, HIP, 0.56],
  [-0.21, HIP, 0.56],
];
/** Where the neck comes out of the shoulders. */
const NECK: Point = [0, 1.08, -0.56];

/** A round barrel, with a soft hump over the shoulders and a full breast below the throat. */
const TRUNK: readonly Section[] = [
  [0.88, 1.02, 0, 0, 0],
  [0.76, 1.01, 0.25, 0.22, 0.3],
  [0.5, 0.98, 0.35, 0.28, 0.35],
  [0.12, 0.94, 0.385, 0.285, 0.375],
  [-0.24, 0.95, 0.36, 0.32, 0.38],
  [-0.48, 0.98, 0.315, 0.37, 0.42],
  [-0.69, 0.96, 0.255, 0.3, 0.41],
  [-0.84, 0.91, 0.165, 0.2, 0.27],
  [-0.92, 0.88, 0, 0, 0],
];
/** From the shoulders up to the back of the head, against the joint of the neck. */
const THROAT: readonly Section[] = [
  [0.3, -0.12, 0, 0, 0],
  [0.18, -0.09, 0.21, 0.24, 0.3],
  [0, 0, 0.19, 0.2, 0.27],
  [-0.17, 0.11, 0.155, 0.155, 0.2],
  [-0.31, 0.2, 0.13, 0.12, 0.15],
  [-0.4, 0.24, 0, 0, 0],
];
/** The head by itself, its brow at the origin and its nose towards -Z: broad, short and soft. */
const SKULL: readonly Section[] = [
  [0.17, 0, 0, 0, 0],
  [0.1, 0.005, 0.135, 0.12, 0.13],
  [-0.01, 0.005, 0.178, 0.148, 0.165],
  [-0.13, -0.008, 0.166, 0.128, 0.155],
  [-0.25, -0.03, 0.132, 0.098, 0.13],
  [-0.36, -0.045, 0.132, 0.092, 0.118],
  [-0.455, -0.055, 0.133, 0.088, 0.105],
  [-0.52, -0.06, 0.098, 0.066, 0.078],
  [-0.548, -0.062, 0, 0, 0],
];
/** Where the head is on the neck, and how far its nose hangs, in radians. */
const HEAD: Point = [0, 0.27, -0.36];
const HANG = 0.52;
const LARGE = 1.12;
/** Its eyes look so far aside, in radians. */
const GAZE = 0.82;
const EYE: Point = [0.141, 0.034, -0.118];

const onNeck = (geometry: BufferGeometry): BufferGeometry =>
  geometry
    .scale(LARGE, LARGE, LARGE)
    .rotateX(-HANG)
    .translate(...HEAD);
const furred = (
  geometry: BufferGeometry,
  paint: (mixed: Color, at: Vector3, normal: Vector3) => void,
): Pelt => ({ geometry: dyed(geometry, HIDE, paint), color: '#FFFFFF', cover: COVER.hair });

/** The hide of the trunk, the neck and the legs in one: darker on top, pale below. */
function hide(mixed: Color, at: Vector3, normal: Vector3): void {
  mixed.lerp(shade, between(normal.y, 0.55, 1) * between(at.y, 1.05, 1.3) * 0.3);
  mixed.lerp(pale, between(-normal.y, 0.2, 0.85) * between(at.y, 0.45, 0.6) * 0.85);
  // Pale stockings that nobody could say where they begin.
  mixed.lerp(pale, (1 - between(at.y, 0.2, 0.62)) * 0.9);
}

/** An ear held out to the side like a leaf, pink inside, and a short horn above it. */
function earAndHorn(side: number): Pelt[] {
  const leaf = (size: number, deep: number): BufferGeometry =>
    smoothLimb(
      [
        [0, 0, 0, 0, 0],
        [side * 0.03, 0.002, 0, 0.034 * size, 0.026 * deep],
        [side * 0.11, 0.004, 0, 0.068 * size, 0.026 * deep],
        [side * 0.19, -0.014, 0, 0.046 * size, 0.018 * deep],
        [side * 0.245, -0.036, 0, 0, 0],
      ],
      3,
      12,
    );
  const horn = smoothLimb(
    [
      [side * 0.074, 0.1, 0.05, 0.04, 0.04],
      [side * 0.115, 0.155, 0.05, 0.036, 0.036],
      [side * 0.152, 0.22, 0.035, 0.027, 0.027],
      [side * 0.156, 0.285, 0.012, 0.015, 0.015],
      [side * 0.144, 0.325, -0.006, 0, 0],
    ],
    3,
    10,
  );
  const at: Point = [side * 0.142, 0.052, 0.03];
  return [
    furred(onNeck(leaf(1, 1).translate(...at)), (mixed, _, normal) => {
      mixed.lerp(shade, between(normal.z, 0.2, 0.9) * 0.25);
    }),
    {
      geometry: onNeck(
        leaf(0.7, 0.7).translate(at[0] + side * 0.018, at[1] - 0.002, at[2] - 0.0125),
      ),
      color: '#EDB49E',
    },
    {
      geometry: onNeck(
        dyed(horn, '#EADFC6', (mixed, { y }) => {
          mixed.lerp(new Color('#5B4B40'), between(y, 0.2, 0.31));
        }),
      ),
      color: '#FFFFFF',
    },
  ];
}

/** The head with all that is on it. */
function face(): Pelt[] {
  // It is painted before it is hung on the neck, by its own measures.
  const skull = dyed(smoothHull(SKULL, 4, { sides: 22 }), HIDE, (mixed, { x, y, z }, normal) => {
    mixed.lerp(shade, between(normal.y, 0.7, 1) * 0.16);
    // A pale ring round the muzzle, and a pink nose.
    mixed.lerp(pale, between(-z, 0.29, 0.37));
    mixed.lerp(pale, between(-normal.y, 0.3, 0.8) * 0.8);
    const nose = between(-z, 0.455, 0.5) * between(y, -0.125, -0.085);
    mixed.lerp(new Color('#D99583'), nose * (1 - between(Math.abs(x), 0.1, 0.125)));
  });
  const jaw = smoothHull(
    [
      [-0.14, -0.11, 0, 0, 0],
      [-0.2, -0.125, 0.08, 0.04, 0.045],
      [-0.33, -0.145, 0.095, 0.04, 0.042],
      [-0.44, -0.152, 0.088, 0.036, 0.034],
      [-0.5, -0.15, 0, 0, 0],
    ],
    4,
    { sides: 14 },
  );
  // A tuft that falls over the brow from between the horns.
  const tuft = [-1, 0, 1].map((step) =>
    furred(
      onNeck(
        smoothLimb(
          [
            [step * 0.022, 0.13, 0.05, 0.03, 0.028],
            [step * 0.034, 0.158, -0.005, 0.034, 0.026],
            [step * 0.046, 0.128, -0.075, 0.022, 0.016],
            [step * 0.052, 0.095, -0.11 + Math.abs(step) * 0.015, 0, 0],
          ],
          3,
          8,
        ),
      ),
      (mixed) => {
        mixed.lerp(shade, 0.42);
      },
    ),
  );
  const nostrils = [-1, 1].map((side): Pelt => ({
    geometry: onNeck(
      ball(0.021, 0.0145, 0.012, 9, 6)
        .rotateZ(side * 0.5)
        .rotateY(-side * 0.45)
        .translate(side * 0.051, -0.052, -0.527),
    ),
    color: '#6B3A33',
  }));
  return [
    { geometry: onNeck(skull), color: '#FFFFFF', cover: COVER.hair },
    { geometry: onNeck(jaw), color: PALE, cover: COVER.hair },
    ...tuft,
    ...nostrils,
    ...[-1, 1].flatMap((side) => {
      const eye = grazerEye({ side, at: EYE, gaze: GAZE, size: 1, rim: PALE, iris: '#6B3F26' });
      for (const { geometry } of eye) onNeck(geometry);
      return [...eye, ...earAndHorn(side)];
    }),
  ];
}

/** A red band round the neck with a brass bell on it, so that its people hear where it is. */
function bell(): Pelt[] {
  const band = new TorusGeometry(1, 0.1, 8, 32)
    .scale(0.192, 0.25, 0.22)
    .rotateX(0.95)
    .translate(0, 0.05, -0.2);
  return [
    { geometry: band, color: '#B93A2C' },
    {
      geometry: limb(
        [
          [0, 0.05, 0, 0, 0],
          [0, 0.05, 0, 0.022, 0.022],
          [0, 0.028, 0, 0.034, 0.034],
          [0, -0.02, 0, 0.041, 0.041],
          [0, -0.034, 0, 0.05, 0.05],
          [0, -0.034, 0, 0, 0],
        ],
        12,
      ),
      color: '#D9A93E',
      y: -0.14,
      z: -0.43,
    },
    { geometry: ball(0.013, 0.016, 0.013, 7, 5), color: '#7A5A24', y: -0.18, z: -0.43 },
  ];
}

/** The upper and the lower part of a leg; the haunches are the fuller ones. */
function leg(haunch: number): readonly [upper: BufferGeometry, lower: BufferGeometry] {
  const upper = smoothLimb(
    [
      [0, 0.2, 0, 0, 0],
      [0, 0.12, 0, 0.09 * haunch, 0.15 * haunch],
      [0, -0.02, 0, 0.118 * haunch, 0.18 * haunch],
      [0, -0.18, 0.005, 0.1, 0.135],
      [0, -0.32, 0.008, 0.078, 0.09],
      [0, -KNEE, 0.004, 0.073, 0.079],
      [0, -KNEE - 0.06, 0, 0, 0],
    ],
    3,
    14,
  );
  const lower = smoothLimb(
    [
      [0, 0.065, 0, 0, 0],
      [0, 0.01, 0, 0.0715, 0.077],
      [0, -0.12, 0.002, 0.059, 0.064],
      [0, -0.26, 0, 0.0595, 0.066],
      [0, -0.345, -0.008, 0.07, 0.081],
      [0, -0.375, -0.012, 0.062, 0.076],
    ],
    3,
    14,
  );
  return [upper, lower];
}

/** Con bò vàng: a soft sandy cow with a bell, large eyes and a small hump over the shoulders. */
export function cow(): readonly AnimalPart[] {
  const trunk = smoothHull(TRUNK, 4, {
    sides: 24,
    // The hump is narrower than the back it stands on.
    swell: (angle, along) => {
      const top = Math.max(Math.sin(angle), 0);
      return 1 - Math.exp(-(((along - 0.74) / 0.1) ** 2)) * top * Math.abs(Math.cos(angle)) * 0.32;
    },
  });
  const neck = smoothHull(THROAT, 3, { sides: 20 });
  const tail = smoothLimb(
    [
      [0, 0.02, -0.06, 0.042, 0.042],
      [0, -0.02, 0.05, 0.034, 0.034],
      [0, -0.2, 0.095, 0.024, 0.024],
      [0, -0.46, 0.085, 0.019, 0.019],
      [0, -0.53, 0.085, 0.034, 0.034],
      [0, -0.63, 0.09, 0.052, 0.052],
      [0, -0.72, 0.092, 0.032, 0.032],
      [0, -0.79, 0.09, 0, 0],
    ],
    3,
    9,
  );
  const legs = (first: number, joints: readonly Point[], haunch: number): AnimalPart[] => {
    const [upper, lower] = leg(haunch);
    const paint =
      (down: number) =>
      (mixed: Color, at: Vector3, normal: Vector3): void => {
        // The top of a leg is a flank and no back.
        hide(mixed, at.setY(Math.min(at.y + HIP - down, 1)), normal);
      };
    return [
      { role: 'leg', first, geometry: pelts([furred(upper, paint(0))]), joints },
      {
        role: 'shin',
        first,
        knee: [0, -KNEE, 0],
        geometry: pelts([
          furred(lower, paint(KNEE)),
          {
            // A hoof, a little wider at the ground.
            geometry: limb(
              [
                [0, KNEE - HIP + 0.1, -0.012, 0.064, 0.078],
                [0, KNEE - HIP + 0.05, -0.018, 0.076, 0.094],
                [0, KNEE - HIP, -0.024, 0.083, 0.104],
                [0, KNEE - HIP, -0.024, 0, 0],
              ],
              14,
            ),
            color: HOOF,
          },
        ]),
        joints,
      },
    ];
  };
  return [
    {
      role: 'body',
      geometry: pelts([furred(trunk, hide)]),
      joints: [[0, 0, 0]],
    },
    {
      role: 'head',
      geometry: pelts([
        furred(neck, (mixed, at, normal) => {
          hide(mixed, at.setY(at.y + NECK[1]), normal);
        }),
        ...face(),
        ...bell(),
      ]),
      joints: [NECK],
    },
    {
      role: 'tail',
      geometry: pelts([
        furred(tail, (mixed, { y }) => {
          mixed.lerp(new Color('#3D2A20'), between(-y, 0.46, 0.54));
        }),
      ]),
      joints: [[0, 1.13, 0.82]],
    },
    ...legs(0, FORE, 1),
    ...legs(2, HIND, 1.16),
  ];
}
