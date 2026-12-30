import { MathUtils } from 'three';
import { createPose, type PlayerPose } from '../Player/PlayerAnimator';
import { jumpForJoy } from './hidePoses';
import { cheerOn } from './recessPoses';
import { drumBeat } from './ropePoses';

/** How people stand who look on at đua xe đạp, start it, and beat the drum for it. */

const { lerp, smoothstep } = MathUtils;
const { sin } = Math;
/** What somebody did before they began to cheer; the same object for everybody. */
const BEFORE = createPose();
const PARTS = Object.keys(BEFORE) as (keyof PlayerPose)[];

/** Cố lên! The leaf hat goes round over the head, and the other hand beats the time. */
export function waveHat(pose: PlayerPose, clock: number, share: number): void {
  const round = clock * 9;
  pose.rightArm = lerp(pose.rightArm, sin(round) * 0.4, share);
  pose.rightElbow = lerp(pose.rightElbow, 0.35, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 2.62 + Math.cos(round) * 0.3, share);
  pose.leftArm = lerp(pose.leftArm, 1.5 + sin(round * 0.5) * 0.35, share);
  pose.leftElbow = lerp(pose.leftElbow, 1.2, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 0.1, share);
  pose.bob += Math.abs(sin(round * 0.5)) * 0.045 * share;
  pose.lean = lerp(pose.lean, 0.1, share);
}

/** A hat in the hand while there is nothing to wave it for: they fan themselves with it. */
export function fanOneself(pose: PlayerPose, clock: number, share: number): void {
  const fan = smoothstep(sin(clock * 0.5), 0.1, 0.4) * share;
  pose.rightArm = lerp(pose.rightArm, 1.05, fan);
  pose.rightElbow = lerp(pose.rightElbow, 1.75 + sin(clock * 9) * 0.2, fan);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 0.1, fan);
}

/** One of those by the road: `kind` tells them apart, and `share` is how much they cheer. */
export function cheerAlong(pose: PlayerPose, kind: number, clock: number, share: number): void {
  if (share < 1e-3) return;
  if (kind % 3 === 0) {
    waveHat(pose, clock, share);
    return;
  }
  Object.assign(BEFORE, pose);
  if (kind % 3 === 1) jumpForJoy(pose, clock);
  else cheerOn(pose, clock * 1.6);
  for (const part of PARTS) pose[part] = lerp(BEFORE[part], pose[part], share);
}

/**
 * Whoever has the flag, `time` seconds after the race has begun, or before: shouldered, up in the
 * air on “ba”, and down with everything they have on “đi!”. `greets` waves it for whoever comes in.
 */
export function raiseFlag(pose: PlayerPose, time: number, greets: number, clock: number): void {
  const up = smoothstep(time, -3.6, -2.9);
  const down = smoothstep(time, -0.06, 0.14);
  const rests = smoothstep(time, 1.3, 2.2);
  // Shouldered: the pole leans back over the right shoulder.
  let [arm, elbow, spread, lean] = [0.42, 1.95, 0.12, 0];
  if (time > -4) {
    arm = lerp(arm, 0.1, up);
    elbow = lerp(elbow, 0.08, up);
    spread = lerp(spread, 2.86 + sin(clock * 5) * 0.03, up);
    // Down it comes before the body, and the knees give.
    arm = lerp(arm, 0.95, down);
    spread = lerp(spread, -0.12, down);
    lean = 0.42 * down * (1 - rests);
    pose.leftKnee = pose.rightKnee = 0.42 * down * (1 - rests);
    pose.leftLeg = pose.rightLeg = 0.2 * down * (1 - rests);
    pose.bob -= 0.035 * down * (1 - rests);
    arm = lerp(arm, 0.42, rests);
    elbow = lerp(elbow, 1.95, rests);
    spread = lerp(spread, 0.12, rests);
  }
  arm = lerp(arm, sin(clock * 7) * 0.3, greets);
  elbow = lerp(elbow, 0.2, greets);
  spread = lerp(spread, 2.45 + Math.cos(clock * 7) * 0.45, greets);
  pose.rightArm = arm;
  pose.rightElbow = elbow;
  pose.rightArmSpread = spread;
  pose.lean = lean;
  pose.nod = 0.12 * up * (1 - down);
}

/** On the drum: with the words of the count, and like rain when somebody comes in. */
export function drumRoll(pose: PlayerPose, time: number, greets: number, clock: number): void {
  const counts = time > -3.2 && time < 0.6;
  const beat = counts ? Math.abs(sin(time * Math.PI)) ** 0.5 : 0.5 + 0.5 * sin(clock * 15);
  drumBeat(pose, 1 - beat, Math.max(counts ? 1 : 0.12, greets), clock);
}

/** Both arms under a tray of glasses, held out before the belly. */
export function holdTray(pose: PlayerPose, offers: number): void {
  pose.leftArm = lerp(0.62, 0.92, offers);
  pose.rightArm = lerp(0.62, 0.92, offers);
  pose.leftElbow = lerp(1.02, 0.72, offers);
  pose.rightElbow = lerp(1.02, 0.72, offers);
  pose.leftArmSpread = -0.1;
  pose.rightArmSpread = -0.1;
  pose.lean = 0.02 + offers * 0.12;
}
