import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** How people stand who play trốn tìm. Each of these sets the limbs of a pose. */

const { lerp } = MathUtils;
const { sin, abs, max } = Math;

/** Úp mặt: the face in the crook of both arms, and those against a pillar. */
export function countAtPillar(pose: PlayerPose): void {
  pose.leftLeg = -0.08;
  pose.rightLeg = -0.2;
  pose.leftKnee = 0.05;
  pose.rightKnee = 0.12;
  pose.leftArm = 1.95;
  pose.rightArm = 2.1;
  pose.leftElbow = 1.55;
  pose.rightElbow = 1.5;
  pose.leftArmSpread = -0.42;
  pose.rightArmSpread = -0.42;
  pose.lean = 0.2;
  pose.twist = 0;
  pose.nod = 0;
  pose.bob = 0;
  pose.offsetZ = 0;
}

/** Thấy rồi! One arm straight out at somebody, the other fist on the hip. */
export function pointAhead(pose: PlayerPose, share: number): void {
  pose.rightArm = lerp(pose.rightArm, 1.52, share);
  pose.rightElbow = lerp(pose.rightElbow, 0.02, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 0.02, share);
  pose.leftArm = lerp(pose.leftArm, -0.3, share);
  pose.leftElbow = lerp(pose.leftElbow, 1.5, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 0.75, share);
  pose.lean = lerp(pose.lean, 0.14, share);
  pose.twist = lerp(pose.twist, 0.28, share);
}

/** Found, and beside themselves with laughter: up and down, with both arms in the air. */
export function jumpForJoy(pose: PlayerPose, clock: number): void {
  const hop = abs(sin(clock * 6.5));
  const wave = sin(clock * 13) * 0.22;
  pose.leftArm = 0.2;
  pose.rightArm = 0.2;
  pose.leftElbow = 0.2;
  pose.rightElbow = 0.2;
  pose.leftArmSpread = 2.6 + wave;
  pose.rightArmSpread = 2.6 - wave;
  pose.leftKnee = max(0.5 - hop, 0) * 1.2;
  pose.rightKnee = pose.leftKnee;
  pose.leftLeg = pose.leftKnee * 0.5;
  pose.rightLeg = pose.rightKnee * 0.5;
  pose.bob = hop * 0.2;
  pose.lean = -0.06;
}

/**
 * Whoever hides cannot keep it up for ever: the shoulders shake with a giggle, a hand goes to the
 * mouth, and the head goes to one side and the other to see if anybody is coming.
 */
export function giveAway(pose: PlayerPose, clock: number, share: number): void {
  if (share <= 0) return;
  pose.bob += abs(sin(clock * 21)) * 0.022 * share;
  pose.lean += (0.13 + sin(clock * 21) * 0.02) * share;
  pose.headYaw += sin(clock * 5.5) * 0.95 * share;
  pose.leftArm = lerp(pose.leftArm, 1.5, share);
  pose.leftElbow = lerp(pose.leftElbow, 2.05, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, -0.28, share);
}

/** Oẳn tù tì, for those who wait: a fist goes up and down, and then it is out. */
export function handGame(pose: PlayerPose, clock: number): void {
  const beat = clock % 2.6;
  const shake = beat < 1.5 ? sin(beat * Math.PI * 4) * 0.32 : 0.34;
  pose.rightArm = 1.05 + shake;
  pose.rightElbow = beat < 1.5 ? 0.95 - shake * 0.6 : 0.25;
  pose.rightArmSpread = -0.1;
  pose.leftArm = -0.25;
  pose.leftElbow = 1.35;
  pose.leftArmSpread = 0.55;
  pose.lean = 0.14;
  pose.leftKnee = 0.12;
  pose.rightKnee = 0.12;
  pose.bob += beat < 1.5 ? abs(sin(beat * Math.PI * 4)) * 0.015 : 0;
}
