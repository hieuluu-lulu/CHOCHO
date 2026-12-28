import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** How people stand and fall who pull on a rope: kéo co. */

const { lerp, smoothstep } = MathUtils;

/**
 * Hò dô ta: sideways to the rope, both hands on it before the chest, the feet dug in ahead and the
 * whole body hanging back from it. `effort` goes from 0, waiting for the beat, to 1, with all they
 * have. The rope is ahead of them.
 */
export function haul(pose: PlayerPose, effort: number): void {
  pose.leftLeg = lerp(0.3, 0.78, effort);
  pose.rightLeg = lerp(-0.12, 0.34, effort);
  pose.leftKnee = lerp(0.32, 0.16, effort);
  pose.rightKnee = lerp(0.46, 0.5, effort);
  pose.leftArm = lerp(1.42, 1.02, effort);
  pose.rightArm = lerp(1.08, 0.72, effort);
  pose.leftElbow = lerp(0.12, 0.72, effort);
  pose.rightElbow = lerp(0.62, 1.2, effort);
  pose.leftArmSpread = -0.3;
  pose.rightArmSpread = -0.3;
  pose.lean = lerp(0.06, -0.52, effort);
  pose.twist = lerp(0.1, 0.22, effort);
  pose.nod = lerp(0, 0.3, effort);
  pose.bob = lerp(-0.03, -0.1, effort);
  pose.offsetZ = lerp(0, 0.14, effort);
}

/** The rope is gone, and down they go on their behinds, legs in the air; `fall` from 0 to 1. */
export function topple(pose: PlayerPose, fall: number): void {
  const down = smoothstep(fall, 0, 0.32);
  const kick = smoothstep(fall, 0.12, 0.4) * (1 - smoothstep(fall, 0.5, 0.86));
  pose.leftLeg = lerp(0.5, 1.5 + kick * 0.5, down);
  pose.rightLeg = lerp(0.3, 1.36 + kick * 0.66, down);
  pose.leftKnee = lerp(0.3, 0.34, down);
  pose.rightKnee = lerp(0.4, 0.62, down);
  pose.leftArm = lerp(1.2, -0.72, down) + kick * 1.4;
  pose.rightArm = lerp(1.2, -0.72, down) + kick * 1.2;
  pose.leftElbow = 0.2;
  pose.rightElbow = 0.2;
  pose.leftArmSpread = lerp(0.2, 0.46, down) + kick * 0.5;
  pose.rightArmSpread = lerp(0.2, 0.46, down) + kick * 0.5;
  pose.lean = lerp(-0.4, -0.36 - kick * 0.24, down);
  pose.twist = 0;
  pose.nod = lerp(0.2, -0.1, down);
  pose.bob = lerp(-0.08, -0.33, down) + kick * 0.02;
  pose.offsetZ = lerp(0.1, 0.3, down);
}

/**
 * At the drum that gives the beat: both sticks go up with hò, dô, and come down with `ta!`.
 * `strain` is how hard everybody pulls just now, and `share` how much of the arms belongs to it.
 */
export function drumBeat(pose: PlayerPose, strain: number, share: number, clock: number): void {
  const up = 1 - strain;
  const idle = Math.sin(clock * 5) * 0.12 * (1 - share);
  pose.leftArm = lerp(0.95, 2.15, up * share) + idle;
  pose.rightArm = lerp(0.95, 2.35, up * share) - idle;
  pose.leftElbow = lerp(0.55, 1, up * share);
  pose.rightElbow = lerp(0.55, 0.85, up * share);
  pose.leftArmSpread = -0.06;
  pose.rightArmSpread = -0.06;
  pose.lean = lerp(0.26, 0.02, up * share);
  pose.leftKnee = 0.14 * strain;
  pose.rightKnee = 0.14 * strain;
  pose.bob -= 0.02 * strain;
}
