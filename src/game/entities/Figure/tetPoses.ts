import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { foldArms } from './raidPoses';

/** How people move at Tết: they wish each other a good year, wrap cakes, and boil them. */

const { lerp } = MathUtils;
const { sin, abs, max } = Math;

/** Khoanh tay chúc Tết: the arms folded, and a deep bow from the hips; `bow` from 0 to 1. */
export function wishWell(pose: PlayerPose, bow: number): void {
  foldArms(pose);
  pose.rightLeg = 0;
  pose.rightKnee = 0;
  pose.lean = lerp(0.04, 0.78, bow);
  pose.nod = lerp(0.06, -0.3, bow);
  pose.offsetZ = bow * 0.07;
}

/**
 * On one's heels on the mat, bent over a cake: `reach` is how far both hands are out over the
 * bowls, 0 to 1; back in the lap they press and fold.
 */
export function wrapCake(pose: PlayerPose, reach: number): void {
  pose.leftLeg = pose.rightLeg = 0.86;
  pose.leftKnee = pose.rightKnee = 2.42;
  pose.leftArm = lerp(0.78, 1.42, reach);
  pose.rightArm = lerp(0.82, 1.5, reach);
  pose.leftElbow = lerp(0.72, 0.18, reach);
  pose.rightElbow = lerp(0.68, 0.14, reach);
  pose.leftArmSpread = pose.rightArmSpread = lerp(-0.26, -0.08, reach);
  pose.lean = lerp(0.2, 0.46, reach);
  pose.twist = 0;
  pose.nod = -0.24;
  pose.bob = -0.24;
  pose.offsetZ = 0.04;
}

/** At the pot: a long stick goes round in it, and now and then a hand wipes the brow. */
export function stirPot(pose: PlayerPose, clock: number): void {
  const round = clock * 2.1;
  const wipe = MathUtils.smoothstep(sin(clock * 0.42), 0.93, 0.98);
  pose.lean = 0.2 + sin(round) * 0.05;
  pose.twist = sin(round) * 0.14;
  pose.nod = -0.18;
  pose.leftLeg = 0.12;
  pose.rightLeg = -0.1;
  pose.leftKnee = pose.rightKnee = 0.12;
  pose.leftArm = lerp(1.2 + sin(round) * 0.18, 1.72, wipe);
  pose.leftElbow = lerp(0.55 + sin(round * 1) * 0.12, 1.95, wipe);
  pose.leftArmSpread = lerp(-0.3, -0.1, wipe);
  pose.rightArm = 1.34 + sin(round) * 0.2;
  pose.rightElbow = 0.42 - sin(round) * 0.16;
  pose.rightArmSpread = sin(round + 1.57) * 0.16 - 0.12;
}

/** Before their flowers: a hand shows them, or calls whoever comes along the road. */
export function sellFlowers(pose: PlayerPose, clock: number): void {
  const calls = MathUtils.smoothstep(sin(clock * 0.5), 0.2, 0.5);
  const beckon = sin(clock * 6) * calls;
  pose.rightArm = lerp(0.7, 2.1, calls) + beckon * 0.14;
  pose.rightElbow = lerp(0.9, 0.55, calls) + beckon * 0.3;
  pose.rightArmSpread = lerp(0.45, 0.3, calls);
  pose.leftArm = -0.3;
  pose.leftElbow = 1.5;
  pose.leftArmSpread = 0.75;
  pose.headYaw += sin(clock * 0.7) * 0.4;
  pose.bob += abs(max(beckon, 0)) * 0.008;
}
