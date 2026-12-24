import type { PlayerPose } from '../Player/PlayerAnimator';

const TAU = Math.PI * 2;
/** How quickly the legs go round, in radians per second, and how often the dog heaves back. */
const SCRAMBLE = 17;
const HEAVES_PER_SECOND = 1.7;

/**
 * Held by the seat of the shorts: running for all one is worth without getting anywhere, arms
 * reaching for whatever is ahead, and yanked back with every heave of whoever holds on. The feet
 * go up in front, never out behind. `time` is how long it has been going on.
 */
export function scramble(pose: PlayerPose, time: number): void {
  const step = Math.sin(time * SCRAMBLE);
  const lift = Math.cos(time * SCRAMBLE);
  const heave = Math.max(Math.sin(time * TAU * HEAVES_PER_SECOND), 0);
  pose.leftLeg = 0.42 + step * 0.62;
  pose.rightLeg = 0.42 - step * 0.62;
  pose.leftKnee = 0.55 + lift * 0.5;
  pose.rightKnee = 0.55 - lift * 0.5;
  pose.leftArm = 1.35 - step * 0.75;
  pose.rightArm = 1.35 + step * 0.75;
  pose.leftElbow = 0.45;
  pose.rightElbow = 0.45;
  pose.leftArmSpread = 0.45;
  pose.rightArmSpread = 0.45;
  pose.lean = 0.46 - heave * 0.34;
  pose.twist = step * 0.16;
  pose.headYaw = Math.sin(time * 10) * 0.32;
  pose.bob = Math.abs(lift) * 0.03 + heave * 0.02;
  // Strains ahead, and is hauled back.
  pose.offsetZ = -0.07 + heave * 0.11;
}

/** Both hands behind the back, over what a pair of shorts no longer covers. */
export function coverUp(pose: PlayerPose): void {
  pose.leftArm = -0.62;
  pose.rightArm = -0.5;
  pose.leftElbow = 0.1;
  pose.rightElbow = 0.22;
  pose.leftArmSpread = -0.34;
  pose.rightArmSpread = -0.3;
}
