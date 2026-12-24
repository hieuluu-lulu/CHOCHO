import type { DogLook } from '../../../data/dogLooks';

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

/** Height of the body's pivot above the ground while standing. */
export const BODY_HEIGHT = 0.33;
/** Length of the upper and of the lower leg; shoulders and hips are two of them above the ground. */
const LEG_SEGMENT = 0.15;
/** Shoulders and hips sit this far below the body's pivot. */
const JOINT_DROP = BODY_HEIGHT - LEG_SEGMENT * 2;
const LEG_X = 0.088;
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
/** Where the tail leaves the rump, how far it leans back and how long its first segment is. */
export const TAILS = {
  curled: { x: 0, y: 0.1, z: 0.235, lean: 0.25, length: 0.13 },
  stub: { x: 0, y: 0.095, z: 0.235, lean: 0.5, length: 0.085 },
} as const;

/** Bone layout of a look. The dog's left is -X, forward is -Z. */
export function createDogRig(look: DogLook): DogRig {
  const ear =
    look.ears === 'floppy' ? { x: 0.103, y: 0.176, z: -0.02 } : { x: 0.074, y: 0.196, z: -0.012 };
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
