import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { putHand } from './putHand';

/** Joints bent part of the way, and hands put where they are wanted: what a pose is made from. */

const { lerp } = MathUtils;

type Part = keyof PlayerPose;
type Bend = Readonly<Partial<Record<Part, number>>>;

/** `share` of the way from what they do to how their joints are bent here. */
export function bend(pose: PlayerPose, to: Bend, share: number): void {
  for (const part of Object.keys(to) as Part[]) {
    const angle = to[part];
    if (angle !== undefined) pose[part] = lerp(pose[part], angle, share);
  }
}

/** Where a hand is wanted, seen from between the feet: to the right, up, and back. */
export const wanted = { x: 0, y: 0, z: 0 };
export function aim(x: number, y: number, z: number): void {
  [wanted.x, wanted.y, wanted.z] = [x, y, z];
}

/** The arms as they were, until both have been put somewhere. */
const HELD: { leftArm: number; leftElbow: number; leftArmSpread: number } & {
  rightArm: number;
  rightElbow: number;
  rightArmSpread: number;
} = {
  ...{ leftArm: 0, leftElbow: 0, leftArmSpread: 0 },
  ...{ rightArm: 0, rightElbow: 0, rightArmSpread: 0 },
};
const ARMS = Object.keys(HELD) as (keyof typeof HELD)[];

/** Both hands go `share` of the way to where `point` aims for each of them. */
export function reach(pose: PlayerPose, share: number, point: (side: -1 | 1) => void): void {
  for (const arm of ARMS) HELD[arm] = pose[arm];
  for (const side of [-1, 1] as const) {
    point(side);
    putHand(pose, side, wanted);
  }
  for (const arm of ARMS) pose[arm] = lerp(HELD[arm], pose[arm], share);
}
