import { MathUtils, Vector3 } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import {
  HAND_DROP,
  HIP_HEIGHT,
  SHOULDER_HEIGHT,
  SHOULDER_X,
  UPPER_ARM_LENGTH,
} from '../Player/playerRig';

const RIGHT = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);
/** So much is left in an elbow that is stretched, or bent, as far as it goes. */
const SLACK = 1e-3;
const at = new Vector3();

/**
 * Bends an arm so that its fist is at a spot, or as close to it as it gets: the left one for -1.
 * The spot is seen from between the feet, to the right, up and back, in the measures of a figure
 * that is not scaled. How the body leans and turns has to be settled before.
 */
export function putHand(
  pose: PlayerPose,
  side: -1 | 1,
  { x, y, z }: { readonly x: number; readonly y: number; readonly z: number },
): void {
  at.set(x, y - HIP_HEIGHT - pose.bob, z - pose.offsetZ);
  at.applyAxisAngle(RIGHT, pose.lean).applyAxisAngle(UP, -pose.twist);
  at.x -= side * SHOULDER_X;
  at.y -= SHOULDER_HEIGHT;
  const [upper, lower] = [UPPER_ARM_LENGTH, HAND_DROP];
  const wanted = at.length() || SLACK;
  const long = MathUtils.clamp(wanted, Math.abs(upper - lower) + SLACK, upper + lower - SLACK);
  at.multiplyScalar(long / wanted);
  const elbow = Math.acos((long ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower));
  // Down the arm, and how far the bent forearm is ahead of that.
  const down = upper + lower * Math.cos(elbow);
  const spread = Math.asin(MathUtils.clamp((side * at.x) / down, -1, 1));
  const hangs = Math.atan2(-lower * Math.sin(elbow), -down * Math.cos(spread));
  const raised = Math.atan2(at.z, at.y) - hangs;
  // The short way round.
  const arm = MathUtils.euclideanModulo(raised + Math.PI, Math.PI * 2) - Math.PI;
  if (side < 0) [pose.leftArm, pose.leftElbow, pose.leftArmSpread] = [arm, elbow, spread];
  else [pose.rightArm, pose.rightElbow, pose.rightArmSpread] = [arm, elbow, spread];
}
