import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** How people move who go along with the lion: ông Địa, the drum, the cymbals, the children. */

const { lerp } = MathUtils;
const { sin, abs, max, PI } = Math;

/**
 * Ông Địa waddles before the lion with his belly out, from one foot to the other, and fans it on;
 * the other hand calls it, or lies on the belly. `lively` is 0 on the way and 1 in a dance.
 */
export function waddle(pose: PlayerPose, clock: number, beat: number, lively: number): void {
  const sway = sin(beat * PI * 0.5);
  const hop = abs(sin(beat * PI * 0.5));
  const fanning = sin(clock * 12);
  pose.lean = -0.16 + hop * 0.05 + lively * 0.05;
  pose.twist = sway * lerp(0.2, 0.42, lively);
  pose.headYaw += -sway * 0.3;
  pose.nod = 0.06 + sin(beat * PI) * 0.1;
  pose.rightArm = lerp(1.25, 1.75, lively) + sway * 0.25;
  pose.rightElbow = 0.75 + fanning * 0.34;
  pose.rightArmSpread = 0.34 + lively * 0.2;
  // On the belly; in a dance it waves to the lion to come nearer.
  pose.leftArm = lerp(0.42, 1.5 + sin(clock * 7) * 0.25, lively);
  pose.leftElbow = lerp(1.15, 0.7 + sin(clock * 7) * 0.5, lively);
  pose.leftArmSpread = lerp(-0.12, 0.45, lively);
  if (lively < 0.05) return;
  const [left, right] = [max(sway, 0), max(-sway, 0)];
  pose.leftLeg = lerp(pose.leftLeg, 0.12 + left * 0.75, lively);
  pose.rightLeg = lerp(pose.rightLeg, 0.12 + right * 0.75, lively);
  pose.leftKnee = lerp(pose.leftKnee, 0.24 + left * 0.9, lively);
  pose.rightKnee = lerp(pose.rightKnee, 0.24 + right * 0.9, lively);
  pose.bob += hop * 0.06 * lively;
}

/** At the drum before the belly: each stick is so high above the skin, 0 to 1. */
export function beatDrum(pose: PlayerPose, left: number, right: number): void {
  pose.leftArm = lerp(0.5, 1.15, left);
  pose.leftElbow = lerp(1.0, 1.35, left);
  pose.rightArm = lerp(0.5, 1.15, right);
  pose.rightElbow = lerp(1.0, 1.35, right);
  pose.leftArmSpread = -0.1 + left * 0.12;
  pose.rightArmSpread = -0.1 + right * 0.12;
  // Whoever carries a drum leans back a little against its weight.
  pose.lean = -0.1 + (1 - max(left, right)) * 0.06;
  pose.nod = 0.02 - (1 - max(left, right)) * 0.1;
  pose.twist = (left - right) * 0.1;
}

/** Cheng! Both plates before the chest: `apart` is how far, 0 as they clash. */
export function clash(pose: PlayerPose, apart: number): void {
  pose.leftArm = pose.rightArm = 1.12 + apart * 0.24;
  pose.leftElbow = pose.rightElbow = 0.62;
  pose.leftArmSpread = pose.rightArmSpread = lerp(-0.4, 0.42, apart);
  pose.lean = -0.04 + (1 - apart) * 0.06;
  pose.nod = 0.04 + apart * 0.08;
}

/** A child claps along with the drum and bobs up and down. */
export function clapAlong(pose: PlayerPose, beat: number, share: number): void {
  const open = abs(sin(beat * PI));
  pose.leftArm = lerp(pose.leftArm, 1.35, share);
  pose.rightArm = lerp(pose.rightArm, 1.35, share);
  pose.leftElbow = lerp(pose.leftElbow, 0.75, share);
  pose.rightElbow = lerp(pose.rightElbow, 0.75, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, -0.52 + open * 0.42, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, -0.52 + open * 0.42, share);
  pose.leftKnee += (1 - open) * 0.22 * share;
  pose.rightKnee += (1 - open) * 0.22 * share;
  pose.bob += open * 0.03 * share;
  pose.lean = lerp(pose.lean, 0.05, share);
}
