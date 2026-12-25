import { MathUtils } from 'three';
import type { PlayerPose } from './PlayerAnimator';

const { lerp, smoothstep } = MathUtils;

/** How long one handful takes, in seconds: of seedlings into the mud, and of tea off the hedge. */
export const STOOP_DURATION = 0.62;
export const PLUCK_DURATION = 0.6;

/** What somebody at work bends; the rest goes on as it was. */
type Joint =
  | 'lean'
  | 'twist'
  | 'bob'
  | 'leftKnee'
  | 'rightKnee'
  | 'leftArm'
  | 'leftElbow'
  | 'leftArmSpread'
  | 'rightArm'
  | 'rightElbow'
  | 'rightArmSpread';
type Bend = Readonly<Record<Joint, number>>;

/** Bent double over the mud: the seedlings in the left hand, the right one down in the water. */
const STOOPED: Bend = {
  lean: 1.05,
  twist: 0.3,
  bob: -0.07,
  leftKnee: 0.55,
  rightKnee: 0.4,
  leftArm: 1.3,
  leftElbow: 0.95,
  leftArmSpread: 0.05,
  rightArm: 1.55,
  rightElbow: 0.05,
  rightArmSpread: 0.02,
};
/** Over the hedge, one hand ahead of the other… */
const LEFT_REACHES: Bend = {
  lean: 0.36,
  twist: -0.22,
  bob: -0.01,
  leftKnee: 0.12,
  rightKnee: 0.12,
  leftArm: 1.32,
  leftElbow: 0.2,
  leftArmSpread: -0.05,
  rightArm: 0.95,
  rightElbow: 0.85,
  rightArmSpread: 0,
};
const RIGHT_REACHES: Bend = {
  ...LEFT_REACHES,
  twist: 0.22,
  leftArm: 0.95,
  leftElbow: 0.85,
  rightArm: 1.32,
  rightElbow: 0.2,
};
/** …and what they have goes over the shoulder into the basket. */
const TOSSES: Bend = {
  ...LEFT_REACHES,
  lean: 0.06,
  twist: -0.24,
  leftArm: 0.7,
  leftElbow: 0.9,
  rightArm: 2.8,
  rightElbow: 1.95,
  rightArmSpread: 0.14,
};
const JOINTS = Object.keys(STOOPED) as Joint[];

/** Down, a handful into the mud, and up again; `progress` goes from 0 to 1. */
export function stoop(pose: PlayerPose, progress: number, share: number): void {
  const down = smoothstep(progress, 0, 0.32) * (1 - smoothstep(progress, 0.62, 1));
  for (const joint of JOINTS) pose[joint] = lerp(pose[joint], STOOPED[joint], down * share);
}

/** Left, right, and over the shoulder with it; `progress` goes from 0 to 1. */
export function pluck(pose: PlayerPose, progress: number, share: number): void {
  const other = smoothstep(progress, 0.2, 0.42);
  const toss = smoothstep(progress, 0.55, 0.78);
  const there = smoothstep(progress, 0, 0.16) * (1 - smoothstep(progress, 0.88, 1));
  for (const joint of JOINTS) {
    const reach = lerp(LEFT_REACHES[joint], RIGHT_REACHES[joint], other);
    pose[joint] = lerp(pose[joint], lerp(reach, TOSSES[joint], toss), there * share);
  }
}
