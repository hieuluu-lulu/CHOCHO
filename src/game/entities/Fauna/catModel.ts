import { type BufferGeometry, type Color, type Vector3 } from 'three';
import { Facets } from '../../world/kit/facets';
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
import { CAT_COATS, type Coat } from './catCoats';

/** Height of the hips and shoulders, and how far down the knee is from there. */
const HIP = 0.19;
const KNEE = 0.095;
/** Where the head sits on the shoulders. */
const NECK: Point = [0, 0.232, -0.142];
const FORE: readonly Point[] = [
  [-0.041, HIP, -0.115],
  [0.041, HIP, -0.115],
];
const HIND: readonly Point[] = [
  [0.049, HIP - 0.006, 0.108],
  [-0.049, HIP - 0.006, 0.108],
];

/** Round at the rump, a little narrower at the shoulders. */
const TRUNK: readonly Section[] = [
  [0.2, 0.193, 0, 0, 0],
  [0.165, 0.193, 0.066, 0.056, 0.066],
  [0.09, 0.189, 0.083, 0.067, 0.083],
  [0, 0.186, 0.079, 0.062, 0.078],
  [-0.085, 0.193, 0.074, 0.062, 0.077],
  [-0.145, 0.206, 0.06, 0.057, 0.068],
  [-0.185, 0.22, 0, 0, 0],
];
/** From the joint of the neck: as round as an orange, with full cheeks. */
const SKULL: readonly Section[] = [
  [0.052, 0.042, 0, 0, 0],
  [0.026, 0.045, 0.064, 0.055, 0.056],
  [-0.025, 0.048, 0.088, 0.069, 0.067],
  [-0.075, 0.045, 0.082, 0.062, 0.062],
  [-0.105, 0.037, 0.055, 0.042, 0.043],
  [-0.12, 0.03, 0, 0, 0],
];
/** Its eyes look this far aside, and a little up, in radians. */
const GAZE = 0.42;
const BROW = 0.3;
const EYE: Point = [0.042, 0.051, -0.1055];

const furred = (
  geometry: BufferGeometry,
  coat: Coat,
  paint: (mixed: Color, at: Vector3, normal: Vector3) => void,
): Pelt => ({
  geometry: dyed(geometry, coat.base, paint),
  color: '#FFFFFF',
  cover: COVER.hair,
});

/** Something on the face over one eye, `proud` metres before it, turned the way the eye looks. */
function overEye(geometry: BufferGeometry, side: number, proud: number): BufferGeometry {
  const [x, y, z] = EYE;
  return geometry
    .rotateX(BROW)
    .rotateY(-side * GAZE)
    .translate(side * (x + Math.sin(GAZE) * proud), y, z - Math.cos(GAZE) * proud);
}

/** Large and round, with a dark rim, a wide pupil and a spark of the sun on the same side of both. */
function eyes(coat: Coat): Pelt[] {
  return [-1, 1].flatMap((side): Pelt[] => [
    { geometry: overEye(ball(0.0262, 0.0252, 0.011, 13, 5), side, -0.002), color: '#2A2320' },
    { geometry: overEye(ball(0.0225, 0.0222, 0.0115, 12, 6), side, 0.001), color: coat.iris },
    { geometry: overEye(ball(0.0128, 0.0182, 0.0075, 10, 5), side, 0.0068), color: '#15100E' },
    {
      geometry: overEye(
        ball(0.0058, 0.0062, 0.003, 7, 4).translate(-0.0068, 0.0085, 0),
        side,
        0.0125,
      ),
      color: '#FFFFFF',
    },
    {
      geometry: overEye(
        ball(0.0028, 0.0028, 0.002, 5, 3).translate(0.006, -0.0075, 0),
        side,
        0.0125,
      ),
      color: '#FFFFFF',
    },
  ]);
}

/** Closed: the fur comes down over the eyes, with the lashes in a bow along the edge. */
function lids(coat: Coat): Pelt[] {
  return [-1, 1].flatMap((side) => {
    const lid = overEye(ball(0.0272, 0.0262, 0.0185, 14, 9), side, -0.002);
    const lashes = limb(
      [-1, -0.5, 0, 0.5, 1].map((step) => [
        step * 0.017,
        -0.004 - (1 - step * step) * 0.0065,
        -0.0165 + step * step * 0.006,
        0.0022,
        0.0022,
      ]),
      5,
    );
    return [
      furred(lid, coat, coat.head),
      { geometry: overEye(lashes, side, -0.002), color: '#3A2E28' } satisfies Pelt,
    ];
  });
}

/** Two puffs, a chin, a small pink nose, and three whiskers to each side. */
function muzzle(): Pelt[] {
  const pale: Pelt = {
    geometry: ball(0.0155, 0.011, 0.012, 9, 6),
    color: '#F8F2E8',
    y: 0.0045,
    z: -0.108,
  };
  const whiskers = new Facets();
  const puffs = [-1, 1].map((side): Pelt => {
    for (let index = 0; index < 3; index += 1) {
      const lift = (index - 1) * 0.02;
      const from: Point = [side * 0.032, 0.02 + lift * 0.25, -0.122];
      const to: Point = [side * 0.115, 0.018 + lift, -0.098];
      for (const above of [-1, 1])
        whiskers.triangle(from, to, [from[0], from[1] + 0.0017, from[2]], [0, 0.02, above]);
    }
    return {
      geometry: ball(0.0205, 0.0155, 0.0155, 9, 6),
      color: '#F8F2E8',
      cover: COVER.hair,
      x: side * 0.0155,
      y: 0.0195,
      z: -0.1165,
    };
  });
  return [
    pale,
    ...puffs,
    // Wider above than below.
    {
      geometry: limb(
        [
          [0, 0.0068, 0, 0.0072, 0.004],
          [0, 0.003, -0.0015, 0.0088, 0.0055],
          [0, -0.0035, 0, 0.0045, 0.004],
          [0, -0.0062, 0.0015, 0, 0],
        ],
        8,
      ),
      color: '#D98079',
      y: 0.0335,
      z: -0.129,
    },
    { geometry: whiskers.build(), color: '#FBF8F2' },
  ];
}

/** Pricked, wide at the root and rounded at the tip, pink inside. */
function ears(coat: Coat): Pelt[] {
  return [-1, 1].flatMap((side): Pelt[] => {
    const shell = (size: number, deep: number): BufferGeometry =>
      limb(
        [
          [0, -0.022, 0, 0.036 * size, 0.02 * deep],
          [0, 0.012, 0, 0.0345 * size, 0.0165 * deep],
          [side * 0.003, 0.04 * size, 0.001, 0.0225 * size, 0.011 * deep],
          [side * 0.0055, 0.06 * size, 0.002, 0.0105 * size, 0.006 * deep],
          [side * 0.0065, 0.068 * size, 0.0025, 0, 0],
        ],
        10,
      )
        .rotateZ(-side * 0.3)
        .rotateY(-side * 0.22);
    const at = [side * 0.0505, 0.098, -0.025] as const;
    return [
      furred(shell(1, 1).translate(...at), coat, (mixed, spot, normal) => {
        coat.head(mixed, spot.setZ(-0.03), normal);
      }),
      {
        geometry: shell(0.72, 0.6).translate(at[0], at[1] + 0.003, at[2] - 0.0085),
        color: '#EBAFA2',
      },
    ];
  });
}

/** The upper and the lower part of a leg, fuller behind than in front. */
function leg(haunch: number): readonly [upper: BufferGeometry, lower: BufferGeometry] {
  const upper = limb(
    [
      [0, 0.024, 0, 0, 0],
      [0, 0.016, 0, 0.015 * haunch, 0.024 * haunch],
      [0, -0.006, 0, 0.0255 * haunch, 0.0385 * haunch],
      [0, -0.034, 0, 0.0255 * haunch, 0.037 * haunch],
      [0, -0.068, 0.001, 0.0225, 0.0275],
      [0, -KNEE, 0.001, 0.0205, 0.0225],
      [0, -KNEE - 0.014, 0, 0.012, 0.014],
      [0, -KNEE - 0.019, 0, 0, 0],
    ],
    10,
  );
  const lower = limb(
    [
      [0, 0.02, 0, 0, 0],
      [0, 0.014, 0, 0.0135, 0.0145],
      [0, 0, 0, 0.0205, 0.0215],
      [0, -0.04, 0, 0.0195, 0.0205],
      [0, -0.062, -0.003, 0.0215, 0.025],
      [0, -0.078, -0.0085, 0.0255, 0.033],
      [0, -0.09, -0.0095, 0.0245, 0.032],
      [0, KNEE - HIP, -0.0085, 0.018, 0.025],
      [0, KNEE - HIP, -0.0085, 0, 0],
    ],
    10,
  );
  return [upper, lower];
}

/** Up in the air with a bend at the tip, as thick there as at the root. */
const TAIL_LINE = [
  [-0.02, -0.022, 0.016],
  [0.004, 0.012, 0.0195],
  [0.04, 0.05, 0.0195],
  [0.092, 0.074, 0.019],
  [0.148, 0.074, 0.019],
  [0.196, 0.056, 0.0195],
  [0.228, 0.03, 0.019],
  [0.24, 0.01, 0.0145],
  [0.243, -0.001, 0],
] as const;

/** Con mèo: a round head with large eyes on a small round body; its head towards -Z. */
function cat(coat: Coat, only: number): AnimalPart[] {
  const trunk = furred(smoothHull(TRUNK, 4, { sides: 18 }), coat, coat.body);
  const skull = furred(smoothHull(SKULL, 4, { sides: 18 }), coat, coat.head);
  const tail = smoothLimb(
    TAIL_LINE.map(([y, z, girth]) => [0, y, z, girth, girth] as const),
    2,
    9,
  );
  const along = ({ y, z }: Vector3): number =>
    between(y, -0.05, 0.3) * 0.75 + between(y, 0.17, 0.25) * between(-z, -0.07, 0) * 0.25;
  const legs = (first: number, joints: readonly Point[], haunch: number): AnimalPart[] => {
    const [upper, lower] = leg(haunch);
    const [x, y, z] = joints[1 - Math.sign(first)] ?? [0, 0, 0];
    /** The coat runs on from the trunk. */
    const paint =
      (down: number) =>
      (mixed: Color, at: Vector3, normal: Vector3): void => {
        coat.body(mixed, at.set(at.x + x, Math.min(at.y + y - down, HIP), at.z + z), normal);
      };
    const parts = { joints, first, only };
    return [
      { role: 'leg', geometry: pelts([furred(upper, coat, paint(0))]), ...parts },
      {
        role: 'shin',
        knee: [0, -KNEE, 0],
        geometry: pelts([furred(lower, coat, paint(KNEE))]),
        ...parts,
      },
    ];
  };
  return [
    { role: 'body', geometry: pelts([trunk]), joints: [[0, 0, 0]], only },
    {
      role: 'head',
      geometry: pelts([skull, ...ears(coat), ...eyes(coat), ...muzzle()]),
      joints: [NECK],
      only,
    },
    { role: 'lid', geometry: pelts(lids(coat)), joints: [NECK], only },
    {
      role: 'tail',
      geometry: pelts([
        furred(tail, coat, (mixed, at) => {
          coat.tail(mixed, along(at));
        }),
      ]),
      joints: [[0, 0.212, 0.178]],
      only,
    },
    ...legs(0, FORE, 1),
    ...legs(2, HIND, 1.18),
  ];
}

/** Every coat has parts of its own: patches cannot be dyed. */
export function cats(): readonly AnimalPart[] {
  return CAT_COATS.flatMap(cat);
}
