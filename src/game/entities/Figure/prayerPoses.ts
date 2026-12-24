import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

/**
 * How people stand, kneel and give at a pagoda: the player and whoever else has come. Each of them
 * sets the limbs and the body of a pose; `share` is how deep the bow is, or how high the tray, from
 * 0 to 1.
 */

const { lerp } = MathUtils;
type Pose = PlayerPose & { nod?: number };

/** Both arms the same: how far they swing forward, bend, and are held apart. */
function arms(pose: Pose, swing: number, elbow: number, spread: number): void {
  pose.leftArm = swing;
  pose.rightArm = swing;
  pose.leftElbow = elbow;
  pose.rightElbow = elbow;
  pose.leftArmSpread = spread;
  pose.rightArmSpread = spread;
}

function legs(pose: Pose, thigh: number, knee: number): void {
  pose.leftLeg = thigh;
  pose.rightLeg = thigh;
  pose.leftKnee = knee;
  pose.rightKnee = knee;
}

/** Chắp tay: on one's feet, the palms together before the chest; xá, a bow from the hips. */
export function standInPrayer(pose: Pose, share: number): void {
  legs(pose, 0.12 * share, 0.14 * share);
  arms(pose, lerp(0.95, 1.5, share), lerp(1.3, 1.05, share), -0.5);
  pose.lean = lerp(0.03, 0.72, share);
  pose.twist = 0;
  pose.nod = -0.12 - share * 0.16;
  pose.bob = 0;
  pose.offsetZ = share * 0.07;
}

/** Quỳ: on one's knees, sitting on the heels; lạy, down until the forehead is on the floor. */
export function kneelInPrayer(pose: Pose, share: number): void {
  legs(pose, lerp(0.86, 1.35, share), lerp(2.42, 2.62, share));
  arms(pose, lerp(0.95, 2.45, share), lerp(1.3, 0.3, share), lerp(-0.5, -0.12, share));
  pose.lean = lerp(0.02, 1.26, share);
  pose.twist = 0;
  pose.nod = lerp(-0.12, 0.05, share);
  pose.bob = lerp(-0.24, -0.29, share);
  pose.offsetZ = lerp(0.02, 0.2, share);
}

/** Holds something out in both hands, and raises it to the brow. */
export function holdInPrayer(pose: Pose, share: number): void {
  legs(pose, 0, 0.04);
  arms(pose, lerp(0.72, 1.62, share), lerp(1, 0.95, share), 0.02);
  pose.lean = lerp(-0.03, 0.2, share);
  pose.twist = 0;
  pose.nod = -0.2 * share;
  pose.bob = 0;
  pose.offsetZ = 0;
}

/** Leans over to put something down in front, with both hands. */
export function reachInPrayer(pose: Pose): void {
  legs(pose, 0.1, 0.12);
  arms(pose, 1.38, 0.32, -0.16);
  pose.lean = 0.36;
  pose.twist = 0;
  pose.nod = -0.2;
  pose.bob = -0.01;
  pose.offsetZ = 0.02;
}

/** Tụng kinh: cross-legged on a cushion, a hand at the chest; the other one knocks on the wood. */
export function chantInPrayer(pose: Pose, knock: number): void {
  legs(pose, 1.36, 2.3);
  arms(pose, 0.95, 1.35, -0.42);
  pose.rightArm = 0.92 - knock * 0.12;
  pose.rightElbow = 0.62 + knock * 0.42;
  pose.rightArmSpread = 0.02;
  pose.lean = 0.08;
  pose.twist = 0;
  pose.nod = -0.16;
  pose.bob = -0.3;
  pose.offsetZ = 0.04;
}
