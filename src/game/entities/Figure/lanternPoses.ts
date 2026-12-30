import { MathUtils, Vector3 } from 'three';
import { craftMoment, createCraftMoment, stoopOf } from '../Fair/craftHands';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { putHand } from './putHand';

/** How people move who make lanterns on a mat, show them, and light their candles. */

const { lerp } = MathUtils;
const moment = createCraftMoment();
const spot = new Vector3();

/** On one's heels: the hips are so far below where they are when one stands. */
export function kneelDown(pose: PlayerPose): void {
  pose.leftLeg = pose.rightLeg = 0.86;
  pose.leftKnee = pose.rightKnee = 2.42;
  pose.twist = 0;
  pose.bob = -0.24;
  pose.offsetZ = 0.04;
}

/**
 * At the work, in steps: both fists go wherever its hands are. Whoever is taller than a child has
 * the same things before them, and bends down farther to them.
 */
export function craftLantern(pose: PlayerPose, work: number, scale = 1): void {
  kneelDown(pose);
  const { left, right } = craftMoment(work, moment);
  const { lift } = moment;
  pose.lean = stoopOf(moment) + (scale - 1) * 0.5;
  // Over to whatever is taken from the mat.
  pose.twist = MathUtils.clamp(-(left.x + right.x) * 0.6, -0.3, 0.3);
  pose.nod = lerp(-0.32, 0.02, lift);
  putHand(pose, -1, spot.copy(left).divideScalar(scale));
  putHand(pose, 1, spot.copy(right).divideScalar(scale));
}

/**
 * Holds a lantern up by its thread in the left hand, for somebody across the mat: `raised` from 0
 * to 1.
 */
export function showLantern(pose: PlayerPose, raised: number, sway: number): void {
  pose.leftArm = lerp(pose.leftArm, 1.75, raised);
  pose.leftElbow = lerp(pose.leftElbow, 0.75, raised);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 0.05, raised) + sway * 0.05 * raised;
  pose.rightArm = lerp(pose.rightArm, 0.75, raised);
  pose.rightElbow = lerp(pose.rightElbow, 0.5, raised);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 0.1, raised);
  pose.lean = lerp(pose.lean, 0.1, raised);
  pose.nod = lerp(pose.nod, 0, raised);
}

const shelter = new Vector3();

/**
 * A match for somebody else's candle: struck in the lap, and then held out over the mat to where
 * their lantern hangs, with the other hand around the flame. `at` is where the left fist goes with
 * it, from between the feet, and `reach` how far it is on its way, 0 to 1.
 */
export function lightCandle(
  pose: PlayerPose,
  reach: number,
  strikes: number,
  at: Readonly<Vector3>,
): void {
  kneelDown(pose);
  pose.offsetZ = lerp(0.04, -0.1, reach);
  pose.lean = lerp(0.24, 0.62, reach);
  pose.nod = lerp(-0.3, 0.32, reach);
  const strike = Math.sin(strikes * Math.PI * 3) * 0.05;
  putHand(pose, -1, spot.set(-0.07 - strike, 0.36, -0.24).lerp(at, reach));
  // The hollow of the other hand keeps the wind off.
  shelter.copy(at).setX(at.x + 0.12);
  putHand(pose, 1, spot.set(0.05, 0.33, -0.25).lerp(shelter, reach * 0.85));
}

/** Carries one before them, up on its stick, in the hand on this `side`: the left one for -1. */
export function carryLantern(pose: PlayerPose, side: -1 | 1, swing: number): void {
  const [arm, elbow, spread] = [0.52 + swing * 0.08, 1.2, 0.26];
  if (side < 0) [pose.leftArm, pose.leftElbow, pose.leftArmSpread] = [arm, elbow, spread];
  else [pose.rightArm, pose.rightElbow, pose.rightArmSpread] = [arm, elbow, spread];
}

/** And waves with the other hand, high above their head: `share` is how far it is up. */
export function waveBeside(pose: PlayerPose, side: -1 | 1, share: number, clock: number): void {
  const wave = Math.sin(clock * 8.5);
  const [arm, elbow, spread] = [0.25, 0.35 + wave * 0.2, 2.35 + wave * 0.3];
  if (side < 0) {
    pose.leftArm = lerp(pose.leftArm, arm, share);
    pose.leftElbow = lerp(pose.leftElbow, elbow, share);
    pose.leftArmSpread = lerp(pose.leftArmSpread, spread, share);
  } else {
    pose.rightArm = lerp(pose.rightArm, arm, share);
    pose.rightElbow = lerp(pose.rightElbow, elbow, share);
    pose.rightArmSpread = lerp(pose.rightArmSpread, spread, share);
  }
}
