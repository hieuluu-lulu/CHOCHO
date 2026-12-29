import { Color, TorusGeometry, type Vector3 } from 'three';
import type { DogLook } from '../../../data/dogLooks';
import { loft } from '../../world/kit/loft';
import type { Point } from '../../world/kit/shapes';
import { DOG_LEGS, TAILS } from './dogRig';
import {
  ball,
  between,
  dyed,
  hull,
  limb,
  type DogPart,
  type Section,
  type Station,
} from './dogShapes';

const WHITE = '#FFFFFF';
/** Forward lean of the neck, which the collar follows. */
const NECK_LEAN = 0.43;
/** Deep in the chest, tucked up at the waist, round at the rump. */
const TRUNK: readonly Section[] = [
  [0.27, 0.05, 0, 0, 0],
  [0.255, 0.05, 0.062, 0.055, 0.07],
  [0.205, 0.045, 0.112, 0.082, 0.108],
  [0.13, 0.04, 0.124, 0.086, 0.104],
  [0.05, 0.034, 0.12, 0.088, 0.098],
  [-0.03, 0.03, 0.128, 0.095, 0.116],
  [-0.11, 0.028, 0.139, 0.106, 0.138],
  [-0.18, 0.032, 0.134, 0.112, 0.142],
  [-0.235, 0.044, 0.104, 0.1, 0.12],
  [-0.268, 0.054, 0.056, 0.06, 0.066],
  [-0.282, 0.06, 0, 0, 0],
];
/** Where a spotted dog has its patches: the middle of each, and how far it reaches. */
const PATCHES = [
  [0.07, 0.1, 0.13, 0.115],
  [-0.11, 0.07, -0.08, 0.105],
  [0.12, 0.02, -0.17, 0.085],
] as const;

/** The trunk: pale below and at the chest, a little darker along the spine. */
export function torso({ colors, patches, girth }: DogLook): DogPart[] {
  const [belly, patch] = [new Color(colors.belly), new Color(patches ?? colors.coat)];
  const trunk = hull(
    TRUNK.map(([z, y, wide, up, down]): Section => [z, y, wide * girth, up, down * girth]),
    { sides: 16 },
  );
  return [
    {
      bone: 'body',
      geometry: dyed(trunk, colors.coat, (mixed, at, normal) => {
        mixed.multiplyScalar(1 - between(normal.y, 0.5, 1) * 0.13);
        if (patches !== undefined) {
          for (const [x, y, z, reach] of PATCHES) {
            const away = Math.hypot(at.x - x, at.y - y, at.z - z);
            mixed.lerp(patch, 1 - between(away, reach * 0.82, reach));
          }
        }
        const under = between(-normal.y, 0.35, 0.85);
        const chest = between(-at.z, 0.2, 0.26) * between(0.1 - at.y, 0, 0.06);
        mixed.lerp(belly, Math.max(under, chest));
      }),
      color: WHITE,
      fur: 1,
    },
  ];
}

/** The neck runs over from the shoulders into the head, with a collar and a tag round it. */
export function neck({ colors }: DogLook): DogPart[] {
  const bib = new Color(colors.belly);
  const throat = limb(
    [
      [0, -0.02, -0.085, 0.09, 0.1],
      [0, 0.05, -0.128, 0.104, 0.118],
      [0, 0.115, -0.168, 0.094, 0.104],
      [0, 0.175, -0.2, 0.087, 0.092],
      [0, 0.24, -0.222, 0.08, 0.08],
    ],
    14,
  );
  const collar = new TorusGeometry(0.102, 0.014, 6, 18)
    .scale(0.97, 1.05, 1)
    .rotateX(Math.PI / 2)
    .rotateX(-NECK_LEAN);
  const follows = { to: 'head', share: ({ y }: Vector3) => between(y, 0.06, 0.25) } as const;
  return [
    {
      bone: 'body',
      geometry: dyed(throat, colors.coat, (mixed, { y }, normal) => {
        mixed.multiplyScalar(1 - between(normal.z, 0.4, 0.95) * 0.13);
        mixed.lerp(bib, between(-normal.z, 0.45, 0.8) * (1 - between(y, 0.2, 0.26) * 0.3));
      }),
      color: WHITE,
      fur: 1,
      bend: follows,
    },
    {
      bone: 'body',
      geometry: collar,
      color: colors.collar,
      y: 0.118,
      z: -0.17,
      bend: follows,
    },
    {
      bone: 'body',
      geometry: ball(7, 5).scale(0.019, 0.022, 0.009),
      color: colors.tag,
      y: 0.058,
      z: -0.277,
      bend: follows,
    },
  ];
}

/** Radius of the ring that a curled tail makes over the back, and how far round it goes. */
const CURL = { radius: 0.066, turn: Math.PI * 1.22, steps: 9 } as const;

/** A stub stands up short; a curled tail rises and rolls forward over the back, bushy and pale below. */
export function tail({ colors, tail: kind, fluff }: DogLook): DogPart[] {
  const { lean, length } = TAILS[kind];
  const pale = new Color(kind === 'stub' ? colors.paws : colors.belly);
  const [up, back] = [Math.cos(lean), Math.sin(lean)];
  /** A place on the first segment of the tail, by its share of the way. */
  const rise = (share: number): Point => [0, up * length * share, back * length * share];
  const share = ({ y }: Vector3): number => between(y, length * up * 0.55, length * up * 1.15);

  if (kind === 'stub') {
    const stump = loft(
      [
        { at: rise(-0.3), wide: 0.042, up: 0.042 },
        { at: rise(0.3), wide: 0.037, up: 0.037 },
        { at: rise(1), wide: 0.029, up: 0.029 },
        { at: rise(1.45), wide: 0.019, up: 0.019 },
        { at: rise(1.75), wide: 0, up: 0 },
      ],
      { sides: 9, up: [1, 0, 0] },
    );
    return [
      {
        bone: 'tail1',
        geometry: dyed(stump, colors.coat, (mixed, { y }) => {
          mixed.lerp(pale, between(y, up * length, up * length * 1.3));
        }),
        color: WHITE,
        fur: 1.3,
        bend: { to: 'tail2', share },
      },
    ];
  }

  const top = rise(1);
  const rings = [-0.25, 0.25, 0.65].map((step, index) => {
    const wide = [0.036, 0.036, 0.041][index] ?? 0.04;
    return { at: rise(step), wide: wide * fluff, up: wide * fluff };
  });
  for (let step = 0; step <= CURL.steps; step += 1) {
    const along = step / CURL.steps;
    const angle = along * CURL.turn;
    // Fullest halfway round, and gone at the tip.
    const wide = 0.045 * Math.sqrt(Math.max(1 - along ** 2.6, 0)) * fluff;
    rings.push({
      at: [0, top[1] + CURL.radius * Math.sin(angle), top[2] - CURL.radius * (1 - Math.cos(angle))],
      wide,
      up: wide,
    });
  }
  const middle = { y: top[1], z: top[2] - CURL.radius };
  return [
    {
      bone: 'tail1',
      geometry: dyed(loft(rings, { sides: 9, up: [1, 0, 0] }), colors.coat, (mixed, at, normal) => {
        if (at.y < top[1] * 0.8 && at.z > middle.z + CURL.radius * 0.6) return;
        // The inside of the curl is the underside of the tail; so is its tip.
        const inwards = -normal.y * (at.y - middle.y) - normal.z * (at.z - middle.z);
        const tip = between(-at.z, CURL.radius * 1.5 - top[2], CURL.radius * 1.9 - top[2]);
        mixed.lerp(pale, Math.max(between(inwards, 0, 0.035), tip * 0.85));
      }),
      color: WHITE,
      fur: 1.5,
      // All of the curl goes with the second bone, also where it comes down again: well before the
      // stem, and not as low as the root of it, whose front is no part of the curl.
      bend: {
        to: 'tail2',
        share: (at) => (at.z < top[2] - 0.07 && at.y > top[1] * 0.45 ? 1 : share(at)),
      },
    },
  ];
}

const { segment: KNEE } = DOG_LEGS;
/** Straight below the shoulder, with a wrist and a paw. */
const FORELEG: readonly Station[] = [
  [0, 0.075, 0.01, 0.03, 0.045],
  [0, 0.03, 0.005, 0.05, 0.075],
  [0, -0.04, 0, 0.046, 0.06],
  [0, -0.1, 0.004, 0.036, 0.043],
  [0, -KNEE, 0.004, 0.032, 0.037],
  [0, -0.21, 0, 0.028, 0.031],
  [0, -0.25, -0.004, 0.03, 0.034],
  [0, -0.268, -0.014, 0.038, 0.05],
  [0, -0.29, -0.02, 0.042, 0.06],
  [0, -0.3, -0.02, 0.036, 0.052],
  [0, -0.3, -0.02, 0, 0],
];
/** A round thigh, the knee in front, the hock behind, and a paw. */
const HIND_LEG: readonly Station[] = [
  [0, 0.09, 0, 0.034, 0.055],
  [0, 0.04, -0.004, 0.058, 0.09],
  [0, -0.02, -0.01, 0.058, 0.088],
  [0, -0.08, -0.018, 0.046, 0.066],
  [0, -0.125, -0.018, 0.036, 0.047],
  [0, -0.17, 0.004, 0.03, 0.036],
  [0, -0.205, 0.024, 0.027, 0.033],
  [0, -0.24, 0.018, 0.026, 0.029],
  [0, -0.266, -0.004, 0.036, 0.046],
  [0, -0.29, -0.018, 0.041, 0.058],
  [0, -0.3, -0.018, 0.035, 0.05],
  [0, -0.3, -0.018, 0, 0],
];
const LEGS = [
  ['legFL', 'legFL2', -1, FORELEG],
  ['legFR', 'legFR2', 1, FORELEG],
  ['legHL', 'legHL2', -1, HIND_LEG],
  ['legHR', 'legHR2', 1, HIND_LEG],
] as const;

/** Each leg is one skin over its knee, with a pale sock and three toes. */
export function legs({ colors }: DogLook): DogPart[] {
  const [sock, claws] = [new Color(colors.paws), new Color(colors.contour)];
  return LEGS.flatMap(([bone, to, side, stations]): DogPart[] => {
    // The top of the leg leans in against the body.
    const line = stations.map(([, y, z, wide, deep]): Station => [
      -side * Math.max(y, 0) * 0.35,
      y,
      z,
      wide,
      deep,
    ]);
    const skin = dyed(limb(line, 9), colors.coat, (mixed, { y, z }, normal) => {
      const inside = between(-normal.x * side, 0.5, 0.95) * between(-y, -0.02, 0.05) * 0.7;
      mixed.lerp(sock, Math.max(between(-y, 0.15, 0.2), inside));
      // The gaps between the toes.
      if (y < -0.28 && z < -0.05) mixed.lerp(claws, 0.12);
    });
    const toes = [-1, 0, 1].map((toe): DogPart => ({
      bone: to,
      geometry: ball(6, 4).scale(0.0155, 0.017, 0.024),
      color: colors.paws,
      x: toe * 0.0235,
      y: KNEE - 0.283,
      z: -0.066 + Math.abs(toe) * 0.009,
    }));
    return [
      {
        bone,
        geometry: skin,
        color: WHITE,
        fur: 0.7,
        bend: { to, share: ({ y }) => between(-y, KNEE - 0.045, KNEE + 0.045) },
      },
      ...toes,
    ];
  });
}
