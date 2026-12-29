import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

const { lerp, smoothstep } = MathUtils;

/**
 * What is only seen on the football field. A pose may be laid over the same body in several pictures
 * of one step: every joint goes towards a value of its own, and nothing is added up.
 */

function hold(
  pose: PlayerPose,
  side: 'left' | 'right',
  [arm, elbow, spread]: readonly [number, number, number],
  amount: number,
): void {
  pose[`${side}Arm`] = lerp(pose[`${side}Arm`], arm, amount);
  pose[`${side}Elbow`] = lerp(pose[`${side}Elbow`], elbow, amount);
  pose[`${side}ArmSpread`] = lerp(pose[`${side}ArmSpread`], spread, amount);
}

/**
 * Ôm đầu: oh no! Both hands fly to the head, the face goes up to the sky, and then down it sinks
 * between the elbows, from one side to the other. `time` has gone by since the goal.
 */
export function slump(pose: PlayerPose, time: number, amount: number): void {
  const sinks = smoothstep(time, 0.45, 0.95);
  const shakes = Math.sin(time * 4.6) * sinks;
  const arms = [lerp(2.75, 2.55, sinks), lerp(1.45, 1.72, sinks), 0.4] as const;
  hold(pose, 'left', arms, amount);
  hold(pose, 'right', arms, amount);
  pose.nod = lerp(pose.nod, lerp(0.34, -0.42, sinks), amount);
  pose.lean = lerp(pose.lean, lerp(-0.14, 0.26, sinks), amount);
  pose.headYaw = lerp(pose.headYaw, 0.26 * shakes, amount);
  pose.twist = lerp(pose.twist, 0.06 * shakes, amount);
  const bent = lerp(0.1, 0.42, sinks);
  pose.leftKnee = lerp(pose.leftKnee, bent, amount);
  pose.rightKnee = lerp(pose.rightKnee, bent, amount);
  pose.leftLeg = lerp(pose.leftLeg, bent * 0.45, amount);
  pose.rightLeg = lerp(pose.rightLeg, bent * 0.45, amount);
  pose.bob = lerp(pose.bob, -0.022 * sinks, amount);
}

/** Here, over here: one arm straight up while the legs run on, and the hand waves. */
export function callForBall(pose: PlayerPose, time: number, amount: number): void {
  hold(pose, 'right', [0.15, 0.12, 2.75 + Math.sin(time * 13) * 0.22], amount);
  pose.nod = lerp(pose.nod, 0.14, amount);
}
