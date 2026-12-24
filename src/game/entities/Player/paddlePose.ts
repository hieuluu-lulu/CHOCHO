import { MathUtils } from 'three';
import type { PlayerPose } from './PlayerAnimator';

const { lerp, smoothstep } = MathUtils;

/** How the joints of whoever paddles are bent at one moment of a stroke. */
type Hold = Readonly<
  Pick<
    PlayerPose,
    | 'lean'
    | 'twist'
    | 'leftArm'
    | 'leftElbow'
    | 'leftArmSpread'
    | 'rightArm'
    | 'rightElbow'
    | 'rightArmSpread'
  >
>;

/** The paddle lies over the knees; it reaches forward, goes in, and is pulled past the hip. */
const REST: Hold = {
  lean: 0.06,
  twist: 0,
  leftArm: 0.9,
  leftElbow: 0.7,
  leftArmSpread: -0.1,
  rightArm: 0.62,
  rightElbow: 0.55,
  rightArmSpread: 0.3,
};
const CATCH: Hold = {
  lean: 0.34,
  twist: 0.42,
  leftArm: 1.95,
  leftElbow: 0.5,
  leftArmSpread: -0.62,
  rightArm: 1.02,
  rightElbow: 0.12,
  rightArmSpread: 0.52,
};
const PULLED: Hold = {
  lean: 0.04,
  twist: -0.34,
  leftArm: 1.5,
  leftElbow: 0.95,
  leftArmSpread: -0.78,
  rightArm: -0.12,
  rightElbow: 0.62,
  rightArmSpread: 0.66,
};
const JOINTS = Object.keys(REST) as (keyof Hold)[];

/** The blade goes in after this share of a stroke, and comes out again after that one. */
export const PADDLE_DIP = { from: 0.24, to: 0.7 } as const;

/**
 * Rowing with a short paddle on the right, one hand on its grip and one on the shaft: `stroke`
 * goes from 0 to 1, and at either end the paddle lies over the knees. `share` is how much of it
 * shows.
 */
export function paddle(pose: PlayerPose, stroke: number, share: number): void {
  const { from, to } = PADDLE_DIP;
  const reach = smoothstep(stroke, 0, from);
  const pull = smoothstep(stroke, from, to);
  const back = smoothstep(stroke, to, 1);
  for (const joint of JOINTS) {
    const ahead = lerp(REST[joint], CATCH[joint], reach);
    const pulled = lerp(ahead, PULLED[joint], pull);
    pose[joint] = lerp(pose[joint], lerp(pulled, REST[joint], back), share);
  }
}
