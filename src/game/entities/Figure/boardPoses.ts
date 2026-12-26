import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** What the right hand of somebody does who drops stones over a board on the ground. */
export interface Sowing {
  /** How much of the arm belongs to it, 0 to 1. */
  work: number;
  /** How far out it goes, 0 to 1, and to which side: the angle to the right, in radians. */
  reach: number;
  aim: number;
  /** 1 as a stone falls from it, and then less and less. */
  dip: number;
}

export function idleSowing(): Sowing {
  return { work: 0, reach: 0, aim: 0, dip: 0 };
}

const { lerp } = MathUtils;
/** Both hands on the knees, and the right one over the squares, near and far. */
const REST = { arm: 0.72, elbow: 0.62, spread: 0.1 } as const;
const NEAR = { arm: 1.1, elbow: 0.42 } as const;
const FAR = { arm: 1.72, elbow: 0.08 } as const;

/**
 * On a low stool before a board on the ground: feet on it, bent forward and looking down, one hand
 * on a knee while the other one sows. `share` of the way from sitting any other way.
 */
export function atBoard(
  pose: PlayerPose,
  { work, reach, aim, dip }: Readonly<Sowing>,
  time: number,
  share: number,
): void {
  const to = (from: number, value: number): number => lerp(from, value, share);
  const breath = Math.sin(time * 1.4) * 0.02;
  pose.lean = to(pose.lean, 0.2 + breath + (0.1 + 0.2 * reach) * work);
  pose.nod = to(pose.nod, -0.16);
  pose.leftLeg = to(pose.leftLeg, 1.42);
  pose.rightLeg = to(pose.rightLeg, 1.36);
  pose.leftKnee = to(pose.leftKnee, 1.4);
  pose.rightKnee = to(pose.rightKnee, 1.3);
  pose.leftArm = to(pose.leftArm, REST.arm);
  pose.leftElbow = to(pose.leftElbow, REST.elbow);
  pose.leftArmSpread = to(pose.leftArmSpread, REST.spread);
  const arm = lerp(NEAR.arm, FAR.arm, reach) + dip * 0.12;
  const elbow = lerp(NEAR.elbow, FAR.elbow, reach) + dip * 0.16;
  // Across the body it gets less far than out to its own side; the shoulders turn along.
  const spread = aim > 0 ? aim * 0.7 : aim * 0.45;
  pose.rightArm = to(pose.rightArm, lerp(REST.arm, arm, work));
  pose.rightElbow = to(pose.rightElbow, lerp(REST.elbow, elbow, work));
  pose.rightArmSpread = to(pose.rightArmSpread, lerp(REST.spread, spread, work));
  pose.twist = to(pose.twist, -aim * 0.42 * work);
  pose.headYaw = to(pose.headYaw, -aim * 0.35 * work);
}
