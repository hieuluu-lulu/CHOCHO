import { MathUtils } from 'three';
import type { PlayerPose } from '../PlayerAnimator';

export { bend } from '../../Figure/schoolPoses';

/**
 * One gesture: `time` has gone by since it began and `share` of all the time it lasts, 0 to 1; and
 * `amount` of it shows over whatever else the player does.
 */
export type Gesture = (pose: PlayerPose, time: number, share: number, amount: number) => void;

type Joints = Readonly<Partial<Record<keyof PlayerPose, number>>>;

/** Both arms the same: swung forward, bent at the elbow, and held away from the body. */
export function arms(arm: number, elbow: number, spread: number): Joints {
  return {
    ...{ leftArm: arm, rightArm: arm, leftElbow: elbow, rightElbow: elbow },
    ...{ leftArmSpread: spread, rightArmSpread: spread },
  };
}

/** Both legs the same: the thigh swung forward, and the knee bent. */
export function legs(leg: number, knee: number): Joints {
  return { leftLeg: leg, rightLeg: leg, leftKnee: knee, rightKnee: knee };
}

/** A fist on the left hip, for as long as the other hand has something to do. */
export const FIST_ON_HIP: Joints = { leftArm: -0.3, leftElbow: 1.5, leftArmSpread: 0.8 };

/** Rises from 0 to 1 between two moments and is back at 0 between two others. */
export function between(at: number, up: number, held: number, down: number, over: number): number {
  const { smoothstep } = MathUtils;
  return smoothstep(at, up, held) - smoothstep(at, down, over);
}
