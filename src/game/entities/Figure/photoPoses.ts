import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { bend } from './schoolPoses';

/** How people stand who are being photographed: everybody in their own way, and all of them stiffly. */

const { sin, abs } = Math;
const { smoothstep } = MathUtils;

export interface Sitter {
  /** Tells them from each other: one stands like this, the next one like that. */
  readonly seed: number;
  readonly clock: number;
  readonly child: boolean;
  readonly old: boolean;
  /** Monks and novices join their palms. */
  readonly devout: boolean;
  /** They keep their seat, and their legs where they are. */
  readonly seated: boolean;
  /** Whether both hands have nothing to hold, or only the left one. */
  readonly free: 'left' | 'both';
}

type Joints = Readonly<Partial<Record<keyof PlayerPose, number>>>;

const both = (arm: number, elbow: number, spread: number): Joints => ({
  ...{ leftArm: arm, rightArm: arm, leftElbow: elbow, rightElbow: elbow },
  ...{ leftArmSpread: spread, rightArmSpread: spread },
});
const LEFT_ON_HIP: Joints = { leftArm: -0.3, leftElbow: 1.5, leftArmSpread: 0.8 };
/** Beside the cheek: hello there. */
const LEFT_BESIDE: Joints = { leftArm: 0.72, leftElbow: 2.15, leftArmSpread: 0.45 };
const RIGHT_BESIDE: Joints = { rightArm: 0.72, rightElbow: 2.15, rightArmSpread: 0.45 };

/** Hands folded over the belly, as for the picture on the altar. */
const FOLDED = both(0.42, 1.22, -0.5);
const PALMS = both(0.98, 1.5, -0.5);
/** Children cannot be made to stand still for it. */
const CHILDREN: readonly Joints[] = [
  { ...LEFT_ON_HIP, ...RIGHT_BESIDE },
  both(0.35, 0.5, 2.35),
  { ...both(-0.3, 1.5, 0.8), lean: -0.08 },
  { ...LEFT_BESIDE, ...RIGHT_BESIDE },
];
const GROWN_UPS: readonly Joints[] = [
  { ...RIGHT_BESIDE, leftArm: 0.02, leftElbow: 0.12, leftArmSpread: 0.16 },
  FOLDED,
  { ...LEFT_ON_HIP, rightArm: 0.02, rightElbow: 0.12, rightArmSpread: 0.16 },
  both(0.02, 0.1, 0.12),
];
const UPRIGHT: Joints = {
  ...{ leftLeg: 0.02, rightLeg: -0.02, leftKnee: 0.03, rightKnee: 0.03 },
  ...{ lean: -0.03, offsetZ: 0 },
};

function handsOf({ seed, child, old, devout, free }: Sitter): Joints {
  if (free === 'left') return LEFT_BESIDE;
  if (devout) return PALMS;
  if (old) return FOLDED;
  const ways = child ? CHILDREN : GROWN_UPS;
  return ways[seed % ways.length] ?? FOLDED;
}

/**
 * Into the lens! `share` of the way from what they were doing; and `mirth` is how much they laugh,
 * once it is taken, and shake with it.
 */
export function poseForPhoto(pose: PlayerPose, sitter: Sitter, share: number, mirth: number): void {
  if (!sitter.seated) bend(pose, UPRIGHT, share);
  bend(pose, handsOf(sitter), share);
  const { clock, seed } = sitter;
  // Heads go a little to one side, and up.
  pose.nod += (0.05 + mirth * 0.1) * share;
  const shake = abs(sin(clock * 12 + seed)) * smoothstep(mirth, 0, 1) * share;
  pose.bob += shake * 0.016;
  pose.lean += (shake * 0.07 - mirth * 0.05) * share;
}
