import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { aim, bend, reach, wanted } from './bending';
import { putHand } from './putHand';

/** How somebody gets along who has one foot bare, until they have their sandal back. */

const { lerp, smoothstep, clamp } = MathUtils;
const { sin, cos, abs, max, PI } = Math;

/** What they do who have one foot bare, one after the other: the bare foot is always held up. */
const ACTS = ['hop', 'look', 'wring', 'call'] as const;
export type BareAct = (typeof ACTS)[number];
/** Each of them for so long, in seconds. */
const ACT_TIME = 3.1;

/** What somebody is at by their clock; and how much of it shows, from 0 to 1. */
export function bareActOf(clock: number): readonly [act: BareAct, share: number, at: number] {
  const at = clock / ACT_TIME;
  const act = ACTS[Math.floor(at) % ACTS.length] ?? 'hop';
  const within = at % 1;
  return [act, smoothstep(within, 0, 0.12) * (1 - smoothstep(within, 0.9, 1)), within];
}

/** On the left foot alone, the right one drawn up before them; `up` of the way. */
function standOnLeft(pose: PlayerPose, clock: number, up: number): void {
  const sway = sin(clock * 3.1);
  bend(
    pose,
    {
      leftLeg: 0.03 + sway * 0.03,
      leftKnee: 0.1,
      rightLeg: 1.14,
      rightKnee: 1.56,
      lean: 0.06 + sway * 0.03,
      twist: sway * 0.06,
    },
    up,
  );
}

/**
 * With one foot bare on stones and stubble: they hop on the other one, bend down and rub it, wring
 * their hands, and call over the hedge. Whoever `leans` on a stick has the left hand on it.
 */
export function goHopping(pose: PlayerPose, clock: number, leans: boolean): void {
  const [act, share, at] = bareActOf(clock);
  standOnLeft(pose, clock, 1);
  pose.leftArm = 0.2;
  pose.rightArm = 0.2;
  pose.leftArmSpread = 0.7 + sin(clock * 3.1) * 0.12;
  pose.rightArmSpread = 0.7 - sin(clock * 3.1) * 0.12;
  pose.leftElbow = 0.5;
  pose.rightElbow = 0.5;
  if (act === 'hop') hop(pose, at, share);
  else if (act === 'look') rubFoot(pose, clock, share);
  else if (act === 'wring') wringHands(pose, clock, share);
  else callOver(pose, clock, share);
  if (leans) lean(pose);
}

/** Three hops, one after the other, with both arms out for balance. */
function hop(pose: PlayerPose, at: number, share: number): void {
  const beat = at * 5;
  const high = beat < 4 ? abs(sin(beat * PI)) : 0;
  pose.bob += high * 0.085 * share;
  bend(
    pose,
    {
      leftKnee: 0.32 - high * 0.3,
      leftLeg: 0.14 - high * 0.1,
      leftArmSpread: 1.15 + high * 0.35,
      rightArmSpread: 1.15 + high * 0.35,
      leftElbow: 0.3,
      rightElbow: 0.3,
      nod: -0.12,
      rightLeg: 0.98,
      rightKnee: 1.5,
    },
    share,
  );
}

/** Ui da: the foot is drawn up, and rubbed with one hand. */
function rubFoot(pose: PlayerPose, clock: number, share: number): void {
  bend(
    pose,
    {
      ...{ lean: 0.34, nod: -0.5, twist: 0.2, rightLeg: 1.5, rightKnee: 1.42 },
      ...{ leftKnee: 0.26, leftLeg: 0.16, bob: -0.02 },
      ...{ leftArmSpread: 1, leftElbow: 0.4 },
    },
    share,
  );
  const rub = sin(clock * 9) * 0.035;
  toFoot(pose, share, rub);
}

/** The right hand at the right foot, wherever that has been drawn up to. */
function toFoot(pose: PlayerPose, share: number, along: number): void {
  const [arm, elbow, spread] = [pose.rightArm, pose.rightElbow, pose.rightArmSpread];
  // Down the thigh, and down the shin from there.
  const thigh = pose.rightLeg;
  const shin = thigh - pose.rightKnee;
  const knee = { y: 0.4 + pose.bob - 0.17 * cos(thigh), z: -0.17 * sin(thigh) };
  aim(
    0.17,
    knee.y - 0.17 * cos(shin) + 0.03,
    knee.z - 0.17 * sin(shin) - 0.05 + along + pose.offsetZ,
  );
  putHand(pose, 1, wanted);
  pose.rightArm = lerp(arm, pose.rightArm, share);
  pose.rightElbow = lerp(elbow, pose.rightElbow, share);
  pose.rightArmSpread = lerp(spread, pose.rightArmSpread, share);
}

/** Đi răng chừ: the hands wring each other before the chest, and the head goes from side to side. */
function wringHands(pose: PlayerPose, clock: number, share: number): void {
  const wring = sin(clock * 8);
  bend(
    pose,
    {
      headYaw: sin(clock * 3.4) * 0.4,
      nod: -0.16,
      lean: 0.14,
      twist: 0,
      rightLeg: 0.86,
      rightKnee: 1.66,
    },
    share,
  );
  // One fist in the other, and round it.
  reach(pose, share, (side) => {
    aim(side * 0.045, 0.68 + side * wring * 0.022, -0.3 + side * wring * 0.02);
  });
}

/** Ông Cửu ơi! Both hands round the mouth, and the whole body goes into it. */
function callOver(pose: PlayerPose, clock: number, share: number): void {
  const shout = max(sin(clock * 3.6), 0);
  bend(
    pose,
    {
      ...{ lean: 0.04 + shout * 0.2, twist: 0, nod: -0.06 + shout * 0.12 },
      ...{ rightLeg: 0.5, rightKnee: 1.62, bob: shout * 0.015 },
    },
    share,
  );
  // Beside the mouth, and as far ahead as they get with the body.
  const low = pose.lean;
  reach(pose, share, (side) => {
    aim(side * 0.15, 0.96 - low * 0.12, -0.24 - low * 0.55);
  });
}

/** Where the fist is that holds on to a stick: out to the left, and a little ahead. */
export const STICK_GRIP = { x: -0.36, y: 0.6, z: -0.12 } as const;
function lean(pose: PlayerPose): void {
  putHand(pose, -1, STICK_GRIP);
}

/** So long it takes to put a sandal on, in seconds; from `ON` of it on it is on the foot. */
export const SHOE_TIME = 1.7;
export const ON = 0.52;

/**
 * Xỏ dép: the foot comes up to the hand that has the sandal, in it goes, and down with it: stamp,
 * stamp, to feel that it is really there. `progress` goes from 0 to 1 and stays there.
 */
export function putOnSandal(pose: PlayerPose, progress: number, leans: boolean): void {
  const at = clamp(progress, 0, 1);
  const up = smoothstep(at, 0.02, 0.2) * (1 - smoothstep(at, 0.56, 0.68));
  const stamp = at > 0.66 && at < 0.98 ? abs(sin(((at - 0.66) / 0.32) * PI * 2)) : 0;
  const raised = max(up, stamp * 0.62);
  bend(
    pose,
    {
      leftLeg: 0.12 * up,
      leftKnee: 0.24 * up,
      rightLeg: 1.42 * raised,
      rightKnee: 1.5 * raised,
      lean: 0.08 + up * 0.34,
      twist: up * 0.22,
      nod: -0.22 - up * 0.26,
      bob: -0.02 * up,
      leftArm: 0.2,
      leftElbow: 0.4,
      leftArmSpread: 0.5 + up * 0.6,
      rightArm: 0.5,
      rightElbow: 0.7,
      rightArmSpread: 0.2,
    },
    1,
  );
  if (up > 0) toFoot(pose, up, 0);
  if (leans) lean(pose);
}

/** Dép tui đây rồi! One foot after the other is held out for all to see, with both arms up. */
export function showOff(pose: PlayerPose, clock: number, leans: boolean): void {
  const beat = sin(clock * 5.4);
  const [left, right] = [max(-beat, 0), max(beat, 0)];
  const wave = sin(clock * 10.8) * 0.18;
  bend(
    pose,
    {
      leftLeg: left * 0.95,
      rightLeg: right * 0.95,
      leftKnee: 0.06 + left * 0.22,
      rightKnee: 0.06 + right * 0.22,
      leftArm: 0.3,
      rightArm: 0.3,
      leftElbow: 0.35,
      rightElbow: 0.35,
      leftArmSpread: 2.35 + wave,
      rightArmSpread: 2.35 - wave,
      lean: -0.05,
      nod: 0.08,
      headYaw: beat * 0.16,
      bob: abs(beat) * 0.05,
    },
    1,
  );
  if (leans) lean(pose);
}
