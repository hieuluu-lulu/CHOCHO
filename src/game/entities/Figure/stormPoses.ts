import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

const { sin, max } = Math;
const { lerp, smoothstep } = MathUtils;

/** What of somebody the poses of a storm go by. */
export interface Drenched {
  /** Tells them apart from whoever stands next to them. */
  readonly seed: number;
  readonly clock: number;
  /** How much they run with something held over their head, wait under a roof, or jump: 0 to 1. */
  readonly hurried: number;
  readonly waiting: number;
  readonly fright: number;
  /** The hand that is free for it, or both. */
  readonly free: 'left' | 'both';
}

/** Whoever waits does one thing after another, each for so many seconds. */
const TURN = 4.6;

/** For somebody caught in the rain, on top of whatever their legs do. */
export function braveStorm(pose: PlayerPose, who: Drenched): void {
  if (who.hurried > 0.01) runForCover(pose, who);
  if (who.waiting > 0.01) waitForSun(pose, who);
  if (who.fright > 0.01) jump(pose, who);
}

/** Bent forward, the head drawn in, and a hand over it, or both by turns. */
function runForCover(pose: PlayerPose, { seed, clock, hurried, free }: Drenched): void {
  const to = (part: keyof PlayerPose, goal: number): void => {
    pose[part] = lerp(pose[part], goal, hurried);
  };
  const shake = sin(clock * 13) * 0.05;
  to('lean', 0.3 + shake * 0.6);
  to('nod', -0.2);
  const side = free === 'left' || seed % 2 === 0 ? 'left' : 'right';
  to(`${side}Arm`, 2.62 + shake);
  to(`${side}Elbow`, 1.62);
  to(`${side}ArmSpread`, -0.16);
  if (free === 'both' && seed % 3 === 0) {
    // Children, and whoever has no hat, hold both hands over their hair.
    to('leftArm', 2.62 + shake);
    to('rightArm', 2.62 - shake);
    to('leftElbow', 1.7);
    to('rightElbow', 1.7);
    to('leftArmSpread', -0.05);
    to('rightArmSpread', -0.05);
  }
}

/** Under the roof: arms round oneself, a palm held out to feel the drops, water wiped off. */
function waitForSun(pose: PlayerPose, { seed, clock, waiting, free }: Drenched): void {
  const at = clock / TURN + seed * 0.61;
  const turn = Math.floor(at) % 4;
  const share = at % 1;
  const on = smoothstep(share, 0, 0.13) * (1 - smoothstep(share, 0.87, 1));
  const to = (part: keyof PlayerPose, goal: number, much = 1): void => {
    pose[part] = lerp(pose[part], goal, waiting * much);
  };
  // Between two of them, and with something in the right hand, they only hug themselves.
  const shiver = sin(clock * 19) * 0.018;
  to('leftArm', 0.86 + shiver);
  to('leftElbow', 1.92);
  to('leftArmSpread', -0.52);
  if (free === 'both') {
    to('rightArm', 0.74 - shiver);
    to('rightElbow', 1.98);
    to('rightArmSpread', -0.52);
  }
  to('lean', 0.07);
  to('nod', 0.04);
  if (turn === 0) {
    // Is it over yet?
    to('leftArm', 1.32 + sin(clock * 2.1) * 0.04, on);
    to('leftElbow', 0.24, on);
    to('leftArmSpread', 0.1, on);
    to('nod', 0.34, on);
    to('lean', 0.12, on);
  } else if (turn === 1) {
    // Out of the eyes with it, and off the hair.
    to('leftArm', 2.36 + sin(clock * 9) * 0.1, on);
    to('leftElbow', 1.86, on);
    to('leftArmSpread', -0.14 + sin(clock * 9) * 0.16, on);
    to('nod', -0.12, on);
  } else if (turn === 2) {
    // One looks at the sky, and at whoever stands beside one.
    to('nod', 0.4, on * smoothstep(share, 0.3, 0.55));
    pose.headYaw += sin(clock * 0.9 + seed) * 0.5 * on * waiting;
  } else {
    // From one foot to the other: it is cold.
    const step = sin(clock * 5.2);
    pose.leftKnee += max(step, 0) * 0.36 * on * waiting;
    pose.rightKnee += max(-step, 0) * 0.36 * on * waiting;
    pose.leftLeg += max(step, 0) * 0.2 * on * waiting;
    pose.rightLeg += max(-step, 0) * 0.2 * on * waiting;
  }
}

/** Trời ơi! Both hands over the ears, the knees give, and slowly up again. */
function jump(pose: PlayerPose, { clock, fright, free }: Drenched): void {
  const share = smoothstep(fright, 0, 0.55);
  const to = (part: keyof PlayerPose, goal: number): void => {
    pose[part] = lerp(pose[part], goal, share);
  };
  const shiver = sin(clock * 31) * 0.05;
  to('leftArm', 1.95 + shiver);
  to('leftElbow', 2.28);
  to('leftArmSpread', 0.62);
  if (free === 'both') {
    to('rightArm', 1.95 - shiver);
    to('rightElbow', 2.28);
    to('rightArmSpread', 0.62);
  }
  to('lean', 0.3);
  to('nod', -0.34);
  pose.leftLeg += 0.34 * share;
  pose.rightLeg += 0.34 * share;
  pose.leftKnee += 0.6 * share;
  pose.rightKnee += 0.6 * share;
}

/** An umbrella held up before the left shoulder; `share` is how far it is up. */
export function holdUmbrella(pose: PlayerPose, clock: number, share: number): void {
  const to = (part: keyof PlayerPose, goal: number): void => {
    pose[part] = lerp(pose[part], goal, share);
  };
  // The wind tugs at it.
  const tug = sin(clock * 2.7) * 0.05 + sin(clock * 7.1) * 0.02;
  to('leftArm', 0.95 + tug);
  to('leftElbow', 1.78 - tug);
  to('leftArmSpread', -0.1);
  to('lean', 0.05);
}
