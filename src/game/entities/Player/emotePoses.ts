import { MathUtils } from 'three';
import type { EmoteId, GestureId } from '../../../data/emotes';
import { slump } from '../Figure/pitchPoses';
import { GESTURE_POSES } from './gestures';
import type { PlayerPose } from './PlayerAnimator';

const { lerp, smoothstep } = MathUtils;

type Pose = PlayerPose;
type Side = 'left' | 'right';

/** Both arms the same: swung forward, bent at the elbow, and held away from the body. */
function arms(pose: Pose, arm: number, elbow: number, spread: number, amount: number): void {
  for (const side of ['left', 'right'] as const) raise(pose, side, arm, elbow, spread, amount);
}

function raise(
  pose: Pose,
  side: Side,
  arm: number,
  elbow: number,
  spread: number,
  amount: number,
): void {
  pose[`${side}Arm`] = lerp(pose[`${side}Arm`], arm, amount);
  pose[`${side}Elbow`] = lerp(pose[`${side}Elbow`], elbow, amount);
  pose[`${side}ArmSpread`] = lerp(pose[`${side}ArmSpread`], spread, amount);
}

function knees(pose: Pose, left: number, right: number, amount: number): void {
  pose.leftKnee = lerp(pose.leftKnee, left, amount);
  pose.rightKnee = lerp(pose.rightKnee, right, amount);
}

/** Vỗ tay: the hands meet before the chest, five times a second. */
function clap(pose: Pose, time: number, amount: number): void {
  const apart = 0.5 + 0.5 * Math.cos(time * Math.PI * 10);
  arms(pose, 1.0, 1.25, lerp(-0.5, -0.12, apart), amount);
  pose.nod += 0.08 * amount;
  pose.bob += Math.abs(Math.sin(time * Math.PI * 5)) * 0.012 * amount;
}

/** Reo hò: both arms up, and off the heels with every shout. */
function cheer(pose: Pose, time: number, amount: number): void {
  const hop = Math.abs(Math.sin(time * Math.PI * 2.6));
  const shake = Math.sin(time * 19) * 0.12;
  raise(pose, 'left', 0.1, 0.25, 2.45 + shake, amount);
  raise(pose, 'right', 0.1, 0.25, 2.45 - shake, amount);
  knees(pose, 0.5 * (1 - hop), 0.5 * (1 - hop), amount);
  pose.bob += (hop * 0.14 - 0.03) * amount;
  pose.nod += 0.22 * amount;
  pose.lean = lerp(pose.lean, -0.06, amount);
}

/** Khoanh tay chào: the arms folded before the chest, and a bow to whoever is older. */
function greet(pose: Pose, share: number, amount: number): void {
  const bow = smoothstep(share, 0.18, 0.42) - smoothstep(share, 0.7, 0.94);
  raise(pose, 'left', 0.78, 1.95, -0.42, amount);
  raise(pose, 'right', 0.92, 1.8, -0.5, amount);
  knees(pose, 0.1 * bow, 0.1 * bow, amount);
  pose.lean = lerp(pose.lean, 0.02 + 0.6 * bow, amount);
  pose.nod = lerp(pose.nod, -0.3 * bow, amount);
  pose.twist = lerp(pose.twist, 0, amount);
}

/** Cười ngặt nghẽo: the hands on the belly, the head back, and the shoulders shaking. */
function laugh(pose: Pose, time: number, amount: number): void {
  const rock = Math.sin(time * 4.2);
  const shake = Math.sin(time * 26);
  raise(pose, 'left', 0.62, 1.5, -0.32, amount);
  raise(pose, 'right', 0.62, 1.5, -0.32, amount);
  knees(pose, 0.22 + 0.1 * rock, 0.22 + 0.1 * rock, amount);
  pose.lean = lerp(pose.lean, 0.12 + 0.2 * rock, amount);
  pose.nod = lerp(pose.nod, 0.34 - 0.22 * rock, amount);
  pose.bob += shake * 0.014 * amount;
}

/** Nhảy múa: from one foot to the other, the hips one way and the arms the other. */
function dance(pose: Pose, time: number, amount: number): void {
  const beat = time * Math.PI * 2.2;
  const sway = Math.sin(beat);
  raise(pose, 'left', 0.35 + 0.3 * sway, 0.9, 1.25 + 0.75 * sway, amount);
  raise(pose, 'right', 0.35 - 0.3 * sway, 0.9, 1.25 - 0.75 * sway, amount);
  knees(pose, 0.28 + 0.26 * sway, 0.28 - 0.26 * sway, amount);
  pose.leftLeg = lerp(pose.leftLeg, 0.16 * sway, amount);
  pose.rightLeg = lerp(pose.rightLeg, -0.16 * sway, amount);
  pose.twist = lerp(pose.twist, 0.42 * sway, amount);
  pose.headYaw += 0.3 * sway * amount;
  pose.bob += (Math.abs(Math.cos(beat)) * 0.07 - 0.03) * amount;
}

/** Rón rén: bent low on tiptoe, the hands like paws, with a look to either side. */
function sneak(pose: Pose, time: number, amount: number): void {
  const step = Math.sin(time * 6.5);
  raise(pose, 'left', 1.05 + 0.3 * step, 1.5, -0.05, amount);
  raise(pose, 'right', 1.05 - 0.3 * step, 1.5, -0.05, amount);
  knees(pose, 0.85 + 0.3 * step, 0.85 - 0.3 * step, amount);
  pose.leftLeg = lerp(pose.leftLeg, 0.5 + 0.22 * step, amount);
  pose.rightLeg = lerp(pose.rightLeg, 0.5 - 0.22 * step, amount);
  pose.lean = lerp(pose.lean, 0.34, amount);
  pose.headYaw += 0.7 * Math.sin(time * 2.6) * amount;
  pose.nod += 0.18 * amount;
}

/** Ú oà: the face down in both hands, as high as short arms get, thrown open, and in them again. */
function peek(pose: Pose, share: number, amount: number): void {
  const open = smoothstep(share, 0.42, 0.52) - smoothstep(share, 0.86, 0.98);
  const [arm, elbow, spread] = [
    lerp(2.2, 1.2, open),
    lerp(0.08, 1.3, open),
    lerp(-0.27, 1.0, open),
  ];
  arms(pose, arm, elbow, spread, amount);
  knees(pose, 0.3 * (1 - open), 0.3 * (1 - open), amount);
  pose.lean = lerp(pose.lean, lerp(0.2, -0.05, open), amount);
  pose.nod = lerp(pose.nod, lerp(-0.62, 0.16, open), amount);
  pose.bob += 0.05 * Math.sin(open * Math.PI) * amount;
}

/** Lại đây: an arm held out, and the hand drawn in again and again; the other on the hip. */
function beckon(pose: Pose, time: number, amount: number): void {
  const draw = 0.5 - 0.5 * Math.cos(time * Math.PI * 3.2);
  raise(pose, 'right', lerp(1.7, 1.45, draw), lerp(0.1, 1.95, draw), 0.16, amount);
  raise(pose, 'left', -0.3, 1.5, 0.75, amount);
  pose.twist = lerp(pose.twist, 0.16, amount);
  pose.lean = lerp(pose.lean, 0.1 - 0.12 * draw, amount);
  pose.nod += 0.14 * draw * amount;
}

/** Đợi với: one arm high up and waving, the other held out, on one leg and the other. */
function halt(pose: Pose, time: number, amount: number): void {
  const hop = Math.abs(Math.sin(time * Math.PI * 2.2));
  raise(pose, 'right', 0.1, 0.25, 1.95 + 0.38 * Math.sin(time * 15), amount);
  raise(pose, 'left', 1.5, 0.12, 0.1, amount);
  knees(pose, 0.55 * (1 - hop), 0.2 * (1 - hop), amount);
  pose.lean = lerp(pose.lean, 0.18, amount);
  pose.bob += (hop * 0.1 - 0.02) * amount;
}

/** Thôi để khi khác: the head goes to and fro, and so does a hand before the chest. */
function refuse(pose: Pose, time: number, amount: number): void {
  const swing = Math.sin(time * 9);
  raise(pose, 'right', 1.15, 1.35, 0.12 + 0.34 * swing, amount);
  raise(pose, 'left', -0.05, 0.3, 0.16, amount);
  pose.headYaw = lerp(pose.headYaw, 0.5 * Math.sin(time * 9 + 0.6), amount);
  pose.nod = lerp(pose.nod, -0.12, amount);
  pose.lean = lerp(pose.lean, -0.09, amount);
  pose.twist = lerp(pose.twist, 0.08 * swing, amount);
}

const isGesture = (id: EmoteId): id is GestureId => id in GESTURE_POSES;

/**
 * Lays what the player shows off over whatever else they do. `time` has gone by since it began,
 * of the `duration` that it lasts, and `amount` of it shows, from 0 to 1.
 */
export function emote(
  pose: PlayerPose,
  id: Exclude<EmoteId, 'wave'>,
  time: number,
  duration: number,
  amount: number,
): void {
  if (isGesture(id)) {
    GESTURE_POSES[id](pose, time, time / duration, amount);
    return;
  }
  switch (id) {
    case 'clap':
      clap(pose, time, amount);
      return;
    case 'cheer':
      cheer(pose, time, amount);
      return;
    case 'greet':
      greet(pose, time / duration, amount);
      return;
    case 'laugh':
      laugh(pose, time, amount);
      return;
    case 'dance':
      dance(pose, time, amount);
      return;
    case 'sneak':
      sneak(pose, time, amount);
      return;
    case 'peek':
      peek(pose, time / duration, amount);
      return;
    case 'beckon':
      beckon(pose, time, amount);
      return;
    case 'halt':
      halt(pose, time, amount);
      return;
    case 'refuse':
      refuse(pose, time, amount);
      return;
    case 'slump':
      slump(pose, time, amount);
  }
}
