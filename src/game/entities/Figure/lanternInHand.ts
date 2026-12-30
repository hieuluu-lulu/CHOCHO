import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

const { lerp } = MathUtils;

/**
 * With a lantern that hangs from a stick, in the hand that has nothing else to hold: before the
 * chest on the way, and down to the ground with it for `stoops` from 0 to 1.
 */
export function withLantern(
  pose: PlayerPose,
  hand: 'left' | 'right',
  stoops: number,
  held: boolean,
  clock: number,
): void {
  const [arm, elbow, spread] =
    hand === 'left'
      ? (['leftArm', 'leftElbow', 'leftArmSpread'] as const)
      : (['rightArm', 'rightElbow', 'rightArmSpread'] as const);
  if (held && stoops === 0) {
    pose[arm] = 0.62 + pose[arm] * 0.08;
    pose[elbow] = 1.02 + Math.sin(clock * 1.3) * 0.02;
    pose[spread] = 0.12;
    return;
  }
  const down = Math.sin(Math.min(stoops, 1) * Math.PI);
  if (down <= 0) return;
  pose[arm] = lerp(held ? 0.62 : pose[arm], 1.42, down);
  pose[elbow] = lerp(held ? 1.02 : pose[elbow], 0.12, down);
  pose[spread] = lerp(pose[spread], 0.16, down);
  pose.lean = lerp(pose.lean, 0.86, down);
  pose.nod = lerp(pose.nod, 0.24, down);
  // Bent knees, the one on the side of the lantern farther ahead.
  const [ahead, behind] = [0.72, 0.42];
  pose.leftLeg = lerp(pose.leftLeg, hand === 'left' ? ahead : behind, down);
  pose.rightLeg = lerp(pose.rightLeg, hand === 'left' ? behind : ahead, down);
  pose.leftKnee = lerp(pose.leftKnee, 1, down);
  pose.rightKnee = lerp(pose.rightKnee, 1, down);
  pose.bob = lerp(pose.bob, -0.09, down);
}
