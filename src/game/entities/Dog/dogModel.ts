import {
  CapsuleGeometry,
  ConeGeometry,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry,
  Uint8BufferAttribute,
  Vector2,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DogLook } from '../../../data/dogLooks';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';

/** Bones in skeleton order; a parent always comes before its children. */
export const DOG_BONES = [
  'root',
  'body',
  'head',
  'jaw',
  'earL',
  'earR',
  'tail1',
  'tail2',
  'legFL',
  'legFL2',
  'legFR',
  'legFR2',
  'legHL',
  'legHL2',
  'legHR',
  'legHR2',
] as const;

export type DogBoneName = (typeof DOG_BONES)[number];

export interface DogBone {
  readonly parent: DogBoneName | null;
  /** Position against the parent in meters at scale 1. No bone is rotated in the bind pose. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type DogRig = Readonly<Record<DogBoneName, DogBone>>;

/** One single-colour shape, rigidly bound to a bone and placed against that bone's origin. */
interface DogPart extends ColoredPart {
  readonly bone: DogBoneName;
}

/** Height of the body's pivot above the ground while standing. */
export const BODY_HEIGHT = 0.33;
/** Length of the upper and of the lower leg; shoulders and hips are two of them above the ground. */
const LEG_SEGMENT = 0.15;
/** Shoulders and hips sit this far below the body's pivot. */
const JOINT_DROP = BODY_HEIGHT - LEG_SEGMENT * 2;
const LEG_X = 0.105;
const SHOULDER_Z = -0.17;
const HIP_Z = 0.19;
/** What an animator has to know to keep the paws on the ground while the body tips or drops. */
export const DOG_LEGS = {
  segment: LEG_SEGMENT,
  /** Shoulders and hips are this far below the body's pivot… */
  drop: JOINT_DROP,
  /** …and this far in front of it and behind it. */
  shoulderZ: SHOULDER_Z,
  hipZ: HIP_Z,
} as const;
/** Forward lean of the neck, which the collar follows. */
const NECK_LEAN = 0.43;
/** Half-axes of the skull, and its center against the head bone. */
const SKULL = { x: 0.165, y: 0.15, z: 0.16, lift: 0.1, forward: -0.05 } as const;
/** White of the eyes and their catchlights; it keeps dark eyes readable on a dark coat. */
const EYE_WHITE = '#F8F5EC';
/** Where the tail leaves the rump, how far it leans back and how long its first segment is. */
const TAILS = {
  curled: { x: 0, y: 0.115, z: 0.235, lean: 0.25, length: 0.15 },
  stub: { x: 0, y: 0.11, z: 0.24, lean: 0.45, length: 0.095 },
} as const;
/** Radius of the ring a curled tail makes over the back. */
const CURL_RADIUS = 0.06;
/** The curl ends this far past the top of its ring, pointing down at the back. */
const CURL_END = -Math.PI * 0.2;
const LEGS = [
  ['legFL', 'legFL2', false],
  ['legFR', 'legFR2', false],
  ['legHL', 'legHL2', true],
  ['legHR', 'legHR2', true],
] as const;

/** Bone layout of a look. The dog's left is -X, forward is -Z. */
export function createDogRig(look: DogLook): DogRig {
  const ear =
    look.ears === 'floppy' ? { x: 0.14, y: 0.185, z: -0.035 } : { x: 0.095, y: 0.205, z: -0.02 };
  const tail = TAILS[look.tail];
  const leg = (side: number, z: number): DogBone => ({
    parent: 'body',
    x: side * LEG_X,
    y: -JOINT_DROP,
    z,
  });
  const shin = (parent: DogBoneName): DogBone => ({ parent, x: 0, y: -LEG_SEGMENT, z: 0 });
  return {
    root: { parent: null, x: 0, y: 0, z: 0 },
    body: { parent: 'root', x: 0, y: BODY_HEIGHT, z: 0 },
    head: { parent: 'body', x: 0, y: 0.19, z: -0.2 },
    jaw: { parent: 'head', x: 0, y: 0.03, z: -0.12 },
    earL: { parent: 'head', x: -ear.x, y: ear.y, z: ear.z },
    earR: { parent: 'head', x: ear.x, y: ear.y, z: ear.z },
    tail1: { parent: 'body', x: tail.x, y: tail.y, z: tail.z },
    tail2: {
      parent: 'tail1',
      x: 0,
      y: tail.length * Math.cos(tail.lean),
      z: tail.length * Math.sin(tail.lean),
    },
    legFL: leg(-1, SHOULDER_Z),
    legFL2: shin('legFL'),
    legFR: leg(1, SHOULDER_Z),
    legFR2: shin('legFR'),
    legHL: leg(-1, HIP_Z),
    legHL2: shin('legHL'),
    legHR: leg(1, HIP_Z),
    legHR2: shin('legHR'),
  };
}

/**
 * The whole dog in its bind pose as one geometry with vertex colours. Every vertex follows exactly
 * one bone (`skinIndex.x`, weight 1), so the pieces stay rigid but cost a single draw call.
 */
export function createDogGeometry(look: DogLook): BufferGeometry {
  const rig = createDogRig(look);
  const parts = [...torso(look), ...head(look), ...ears(look), ...tail(look), ...legs(look)];
  const origins = new Map<DogBoneName, { x: number; y: number; z: number }>();
  const pieces: BufferGeometry[] = [];

  DOG_BONES.forEach((name, index) => {
    const bone = rig[name];
    const base = bone.parent ? origins.get(bone.parent) : undefined;
    const origin = {
      x: bone.x + (base?.x ?? 0),
      y: bone.y + (base?.y ?? 0),
      z: bone.z + (base?.z ?? 0),
    };
    origins.set(name, origin);

    const own = parts.filter((part) => part.bone === name);
    if (own.length === 0) return;
    const piece = mergeColoredParts(
      own.map((part) => ({
        geometry: part.geometry,
        color: part.color,
        x: (part.x ?? 0) + origin.x,
        y: (part.y ?? 0) + origin.y,
        z: (part.z ?? 0) + origin.z,
      })),
    );
    const count = piece.getAttribute('position').count;
    // A byte is plenty for a dog's bones, and for weights that are all or nothing.
    const indices = new Uint8Array(count * 4);
    const weights = new Uint8Array(count * 4);
    for (let i = 0; i < count; i += 1) {
      indices[i * 4] = index;
      weights[i * 4] = 255;
    }
    piece.setAttribute('skinIndex', new Uint8BufferAttribute(indices, 4));
    piece.setAttribute('skinWeight', new Uint8BufferAttribute(weights, 4, true));
    pieces.push(piece);
  });
  return mergeGeometries(pieces);
}

/** Surface of revolution around Y from `[radius, height]` pairs, listed bottom to top. */
function turned(profile: readonly (readonly [number, number])[], segments: number): LatheGeometry {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments,
  );
}

/** Unit sphere to be scaled into shape; the segment counts fit how large it is on screen. */
function ball(segments: number, rings: number): SphereGeometry {
  return new SphereGeometry(1, segments, rings);
}

/** Lays a shape that was built upright along the body: its top becomes its front. */
function lengthwise<T extends BufferGeometry>(geometry: T): T {
  return geometry.rotateX(-Math.PI / 2);
}

/** Where a spotted dog has its patches, and how wide and long the ball is that makes each. */
const TORSO_PATCHES = [
  [0.05, 0.062, 0.1, 0.115, 0.115],
  [-0.075, 0.03, -0.09, 0.1, 0.095],
  [0.07, -0.02, -0.16, 0.095, 0.07],
] as const;

/** Barrel chest tapering to the rump, a short neck with a collar and tag, and a pale bib. */
function torso({ colors, patches }: DogLook): DogPart[] {
  const barrel = lengthwise(
    turned(
      [
        [0, -0.285],
        [0.09, -0.275],
        [0.145, -0.22],
        [0.16, -0.12],
        [0.158, 0],
        [0.17, 0.1],
        [0.178, 0.17],
        [0.155, 0.235],
        [0.09, 0.275],
        [0, 0.285],
      ],
      12,
    ),
  ).scale(0.94, 1, 1);
  const neck = turned(
    [
      [0.11, -0.03],
      [0.1, 0.05],
      [0.09, 0.13],
    ],
    8,
  ).rotateX(-NECK_LEAN);
  const collar = new TorusGeometry(0.1, 0.021, 5, 10).rotateX(Math.PI / 2).rotateX(-NECK_LEAN);
  // Patches are shallow caps that stand a hair out of the barrel.
  const spots = (patches === undefined ? [] : TORSO_PATCHES).map(
    ([x, y, z, wide, long]): DogPart => ({
      bone: 'body',
      geometry: ball(8, 5).scale(wide, wide, long),
      color: patches ?? colors.coat,
      x,
      y,
      z,
    }),
  );
  return [
    ...spots,
    { bone: 'body', geometry: barrel, color: colors.coat },
    {
      bone: 'body',
      geometry: ball(8, 6).scale(0.12, 0.125, 0.105),
      color: colors.belly,
      y: -0.05,
      z: -0.19,
    },
    { bone: 'body', geometry: neck, color: colors.coat, y: 0.08, z: -0.15 },
    { bone: 'body', geometry: collar, color: colors.collar, y: 0.135, z: -0.175 },
    {
      bone: 'body',
      geometry: ball(6, 4).scale(0.024, 0.028, 0.016),
      color: colors.tag,
      y: 0.082,
      z: -0.286,
    },
  ];
}

/** Depth of the skull's surface at a point of the face, against the head bone. */
function skullZ(x: number, y: number): number {
  const across = x / SKULL.x;
  const up = (y - SKULL.lift) / SKULL.y;
  return SKULL.forward - SKULL.z * Math.sqrt(Math.max(1 - across ** 2 - up ** 2, 0));
}

/** Big round skull with a short muzzle, cartoon eyes, and a lower jaw that carries the tongue. */
function head({ colors, browDots, patches }: DogLook): DogPart[] {
  /** Places a feature on the face, turned to face outwards, `proud` meters above the fur. */
  const onFace = (
    geometry: BufferGeometry,
    color: string,
    x: number,
    y: number,
    proud: number,
  ): DogPart => ({
    bone: 'head',
    geometry: geometry.rotateY(-Math.atan2(x, SKULL.x) * 0.9),
    color,
    x,
    y,
    z: skullZ(x, y) - proud,
  });

  const parts: DogPart[] = [
    {
      bone: 'head',
      geometry: ball(14, 10).scale(SKULL.x, SKULL.y, SKULL.z),
      color: colors.coat,
      y: SKULL.lift,
      z: SKULL.forward,
    },
    {
      bone: 'head',
      geometry: lengthwise(new CapsuleGeometry(0.06, 0.09, 3, 8)).scale(1.05, 0.9, 1),
      color: colors.muzzle,
      y: 0.06,
      z: -0.215,
    },
    {
      bone: 'head',
      geometry: ball(6, 4).scale(0.034, 0.026, 0.028),
      color: colors.nose,
      y: 0.094,
      z: -0.312,
    },
    {
      // Hidden inside the muzzle until the jaw drops.
      bone: 'jaw',
      geometry: lengthwise(new CapsuleGeometry(0.045, 0.1, 2, 6)).scale(1, 0.5, 1),
      color: colors.muzzle,
      y: -0.005,
      z: -0.085,
    },
    {
      bone: 'jaw',
      geometry: ball(6, 4).scale(0.03, 0.009, 0.06),
      color: colors.tongue,
      y: 0.02,
      z: -0.105,
    },
  ];
  // One dark cheek and eye, as if it had looked into a coal bucket.
  if (patches !== undefined)
    parts.push(onFace(ball(9, 6).scale(0.068, 0.08, 0.02), patches, 0.08, 0.15, -0.012));
  for (const side of [-1, 1]) {
    const x = side * 0.074;
    parts.push(
      onFace(ball(6, 3).scale(0.04, 0.046, 0.014), EYE_WHITE, x, 0.14, -0.002),
      onFace(ball(7, 4).scale(0.028, 0.034, 0.012), colors.eye, x, 0.138, 0.009),
      // Catchlights on the same side of both eyes, as from one sun.
      onFace(ball(4, 2).scale(0.009, 0.009, 0.006), EYE_WHITE, x - 0.011, 0.152, 0.018),
    );
    if (browDots) {
      parts.push(
        onFace(ball(6, 4).scale(0.021, 0.015, 0.008), colors.brow, side * 0.07, 0.2, 0.002),
      );
    }
  }
  return parts;
}

/** Pricked ears stand up with a pale inside; floppy ears hang from the sides of the skull. */
function ears({ colors, ears: kind }: DogLook): DogPart[] {
  return [-1, 1].flatMap((side): DogPart[] => {
    const bone = side < 0 ? 'earL' : 'earR';
    if (kind === 'floppy') {
      const flap = ball(8, 6)
        .scale(0.03, 0.1, 0.065)
        .translate(side * 0.01, -0.08, 0)
        .rotateZ(side * 0.18);
      return [{ bone, geometry: flap, color: colors.coat }];
    }
    const lean = -side * 0.22;
    const shell = new ConeGeometry(0.062, 0.16, 5).scale(1, 1, 0.5).translate(0, 0.07, 0);
    const inside = new ConeGeometry(0.036, 0.1, 4).scale(1, 1, 0.4).translate(0, 0.058, -0.02);
    return [
      { bone, geometry: shell.rotateZ(lean), color: colors.coat },
      { bone, geometry: inside.rotateZ(lean), color: colors.muzzle },
    ];
  });
}

/** A stub stands up short; a curled tail rises and rolls forward over the back. */
function tail({ colors, tail: kind }: DogLook): DogPart[] {
  const { lean } = TAILS[kind];
  if (kind === 'stub') {
    const base = turned(
      [
        [0.04, -0.02],
        [0.032, 0.05],
        [0.024, 0.095],
      ],
      7,
    );
    const tip = turned(
      [
        [0.025, -0.01],
        [0.02, 0.03],
        [0, 0.06],
      ],
      7,
    );
    return [
      { bone: 'tail1', geometry: base.rotateX(lean), color: colors.coat },
      { bone: 'tail2', geometry: tip.rotateX(lean), color: colors.paws },
    ];
  }

  const base = turned(
    [
      [0.045, -0.02],
      [0.04, 0.07],
      [0.034, 0.15],
    ],
    7,
  );
  // An arc in the plane of the spine that starts at the bone, rises, and comes down ahead of it.
  const curl = new TorusGeometry(CURL_RADIUS, 0.033, 6, 9, Math.PI + 0.15 - CURL_END)
    .rotateZ(CURL_END)
    .rotateY(Math.PI / 2)
    .translate(0, 0, -CURL_RADIUS);
  return [
    { bone: 'tail1', geometry: base.rotateX(lean), color: colors.coat },
    { bone: 'tail2', geometry: curl, color: colors.coat },
    { bone: 'tail2', geometry: ball(6, 4).scale(0.034, 0.034, 0.034), color: colors.coat },
    {
      bone: 'tail2',
      geometry: ball(6, 4).scale(0.037, 0.037, 0.037),
      color: colors.paws,
      y: CURL_RADIUS * Math.sin(CURL_END),
      z: -CURL_RADIUS * (1 + Math.cos(CURL_END)),
    },
  ];
}

/** Two rounded segments per leg; the lower one is a sock with a chunky paw. */
function legs({ colors }: DogLook): DogPart[] {
  return LEGS.flatMap(([upperBone, lowerBone, hind]): DogPart[] => {
    const girth = hind ? 0.012 : 0;
    const upper = turned(
      [
        [0, -0.172],
        [0.042, -0.16],
        [0.056 + girth, -0.04],
        [0.06 + girth, 0.03],
        [0, 0.048],
      ],
      7,
    );
    const lower = turned(
      [
        [0.04, -0.125],
        [0.044, -0.03],
        [0.032, 0.022],
        [0, 0.03],
      ],
      7,
    );
    return [
      { bone: upperBone, geometry: upper, color: colors.coat },
      { bone: lowerBone, geometry: lower, color: colors.paws },
      {
        bone: lowerBone,
        geometry: ball(6, 4).scale(0.06, 0.04, 0.078),
        color: colors.paws,
        y: -0.11,
        z: -0.02,
      },
    ];
  });
}
