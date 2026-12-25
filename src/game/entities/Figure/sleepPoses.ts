import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { HIP_HEIGHT } from '../Player/playerRig';

/** The back of whoever lies down is so far below the middle of their hips. */
const BACK = 0.12;
/** They breathe so slowly, in radians per second. */
const BREATH = 1.5;

/** In a hammock their back and their legs hang higher than their hips. */
const CURVE = { back: 0.34, legs: 0.3, nod: 0.12 } as const;

/** As in bed, but bent as the cloth of a hammock is. */
export function lounge(pose: PlayerPose, time: number): void {
  lie(pose, time, 1);
  pose.lean += CURVE.back;
  pose.nod += CURVE.nod;
  pose.leftLeg += CURVE.legs;
  pose.rightLeg += CURVE.legs;
}

/** On their back with both hands on the belly, which goes up and down. `share` of it, 0 to 1. */
export function lie(pose: PlayerPose, time: number, share: number): void {
  const { lerp } = MathUtils;
  const breath = Math.sin(time * BREATH);
  pose.tilt = lerp(pose.tilt, Math.PI / 2, share);
  pose.bob = lerp(pose.bob, BACK - HIP_HEIGHT, share);
  pose.offsetZ = lerp(pose.offsetZ, 0, share);
  pose.lean = lerp(pose.lean, 0.05 + breath * 0.012, share);
  pose.twist = lerp(pose.twist, 0, share);
  pose.nod = lerp(pose.nod, -0.12, share);
  pose.headYaw = lerp(pose.headYaw, 0.22, share);
  pose.leftLeg = lerp(pose.leftLeg, 0.03, share);
  pose.rightLeg = lerp(pose.rightLeg, 0.34, share);
  pose.leftKnee = lerp(pose.leftKnee, 0.05, share);
  pose.rightKnee = lerp(pose.rightKnee, 0.62, share);
  for (const side of ['left', 'right'] as const) {
    pose[`${side}Arm`] = lerp(pose[`${side}Arm`], 0.42 + breath * 0.02, share);
    pose[`${side}Elbow`] = lerp(pose[`${side}Elbow`], 1.25, share);
    pose[`${side}ArmSpread`] = lerp(pose[`${side}ArmSpread`], -0.1, share);
  }
}
