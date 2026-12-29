import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { HIP_HEIGHT } from '../Player/playerRig';

/** The back of whoever lies down is so far below the middle of their hips. */
const BACK = 0.12;
/** They breathe so slowly, in radians per second. */
const BREATH = 1.5;

/** How high one sits on a bed, over what lies on it. */
const SEAT = 0.13;

/**
 * Woken: over `lie`, up from the pillow with a push of both hands, a fist rubs one eye, and then
 * the hands rest on the legs, which stay where they are, and the head turns to whoever it was.
 * `up` runs from 0 to 1, and back.
 */
export function sitUp(pose: PlayerPose, time: number, up: number, headYaw: number): void {
  const { lerp, smoothstep } = MathUtils;
  const share = smoothstep(up, 0, 0.55);
  if (share <= 0) return;
  const drowsy = smoothstep(up, 0.42, 0.58) * (1 - smoothstep(up, 0.88, 1));
  const push = Math.sin(share * Math.PI);
  pose.tilt = lerp(Math.PI / 2, 0.06, share);
  pose.bob = lerp(BACK, SEAT, share) - HIP_HEIGHT;
  pose.lean = lerp(pose.lean, 0.14, share);
  // The legs stay on the bed while the back comes up from it.
  const flat = Math.PI / 2 - pose.tilt;
  pose.leftLeg = lerp(pose.leftLeg, 0.05, share) + flat;
  pose.rightLeg = lerp(pose.rightLeg, 0.24, share) + flat;
  pose.leftKnee = lerp(pose.leftKnee, 0.08, share);
  pose.rightKnee = lerp(pose.rightKnee, 0.46, share);
  // Both hands behind them on the way up, and then in their lap.
  pose.leftArm = lerp(pose.leftArm, 0.55, share) - push * 0.9;
  pose.rightArm = lerp(pose.rightArm, 0.6, share) - push * 0.9;
  pose.leftElbow = lerp(pose.leftElbow, 0.5, share);
  pose.rightElbow = lerp(pose.rightElbow, 0.55, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 0.08, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 0.02, share);
  pose.nod = lerp(pose.nod, 0.04, share);
  pose.headYaw = lerp(pose.headYaw, headYaw, smoothstep(up, 0.5, 0.95));
  rubEye(pose, time, drowsy);
}

/** Not awake yet: the head hangs, and a fist goes round and round in one eye. */
export function rubEye(pose: PlayerPose, time: number, share: number): void {
  const { lerp } = MathUtils;
  if (share <= 0) return;
  const round = time * 11;
  pose.rightArm = lerp(pose.rightArm, 1.62 + Math.sin(round) * 0.04, share);
  pose.rightElbow = lerp(pose.rightElbow, 2.28 + Math.cos(round) * 0.05, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, -0.2 + Math.cos(round) * 0.03, share);
  pose.nod = lerp(pose.nod, -0.16, share);
  pose.headYaw = lerp(pose.headYaw, -0.1, share);
}

/** Whether somebody lies on their back, where no hat stays on. Not so upside down in the air. */
export const liesOnBack = ({ tilt, bob }: Pick<PlayerPose, 'tilt' | 'bob'>): boolean =>
  tilt > 1.1 && bob < -0.15;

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
