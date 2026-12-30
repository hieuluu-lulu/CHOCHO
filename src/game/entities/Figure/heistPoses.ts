import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { aim, bend, reach } from './bending';
import { pant } from './raidPoses';

/**
 * How people move who play lấy lại dép: with a fish at the gate, on a pile of bricks, and through a
 * hole in a hedge to the sandals and back.
 */

const { smoothstep } = MathUtils;
const { sin, cos, abs, max, PI } = Math;

/** One wave of the fish takes so long, in seconds, and one whistle. */
export const WAVE_TIME = 0.62;
export const WHISTLE_TIME = 1.25;
/** Down to the ground for a pair, and up again with it. */
export const TAKE_TIME = 0.9;
/** The hands are at what lies there between these shares of it. */
export const TAKEN = [0.3, 0.55] as const;

/**
 * Nhử: a stick held out in the right hand, with the fish on a string at its end; the left hand
 * beckons. `wave` goes from 0 to 1 while the arm goes up and down with it, twice; 1 is at rest.
 */
export function dangleFish(pose: PlayerPose, clock: number, wave: number, share: number): void {
  const flick = wave < 1 ? sin(wave * PI * 4) * (1 - wave * 0.35) : 0;
  const swing = wave < 1 ? sin(wave * PI * 2) : 0;
  const idle = sin(clock * 2.3) * 0.05;
  const tap = max(sin(clock * 5.2), 0);
  bend(
    pose,
    {
      rightArm: 0.92 + flick * 0.5 + idle,
      rightElbow: 0.72 + flick * 0.12,
      // Out to the side: whoever stands behind them has to see the fish as well.
      rightArmSpread: 0.5 + swing * 0.26,
      // Lại đây: the fingers of the other hand draw them near.
      leftArm: 0.92,
      leftElbow: 1.05 + sin(clock * 7) * 0.32,
      leftArmSpread: 0.34,
      lean: 0.2 + flick * 0.06,
      twist: 0.2 + swing * 0.14,
      nod: 0.02,
      leftKnee: 0.2 + tap * 0.12,
      rightKnee: 0.12,
      leftLeg: 0.16 + tap * 0.06,
      rightLeg: -0.06,
      bob: -0.012 + abs(flick) * 0.02,
    },
    share,
  );
}

/**
 * Huýt sáo: two fingers of the right hand between the lips, the elbow out to the side, the other
 * fist on the hip; a deep breath first, and then all of it comes out at once.
 */
export function whistleOut(pose: PlayerPose, progress: number, share: number): void {
  const breath = smoothstep(progress, 0, 0.22) * (1 - smoothstep(progress, 0.26, 0.4));
  const blow = smoothstep(progress, 0.28, 0.42) * (1 - smoothstep(progress, 0.82, 1));
  // The shoulder comes forward, or the arm would be too short for the mouth.
  const turn = 0.6;
  bend(
    pose,
    {
      rightArm: 0.64,
      rightElbow: 2.24,
      rightArmSpread: 1.3,
      leftArm: -0.3,
      leftElbow: 1.5,
      leftArmSpread: 0.75,
      twist: turn,
      headYaw: -turn,
      lean: -0.1 * breath + 0.12 * blow,
      nod: -0.2 + sin(progress * 60) * 0.012 * blow,
      bob: breath * 0.02 - blow * 0.012,
      leftKnee: blow * 0.12,
      rightKnee: blow * 0.12,
      leftLeg: blow * 0.06,
      rightLeg: blow * 0.06,
    },
    share,
  );
}

/**
 * Over the hedge from the bricks: a hand over the eyes, the head low, and the whole upper body goes
 * from one side to the other, so that the hand stays where it is needed.
 */
export function peerOver(pose: PlayerPose, clock: number, share: number): void {
  const scan = sin(clock * 0.9);
  bend(
    pose,
    {
      rightArm: 2.3,
      rightElbow: 0.72,
      rightArmSpread: 0.42,
      leftArm: -0.3,
      leftElbow: 1.5,
      leftArmSpread: 0.75,
      lean: 0.2,
      twist: 0.6 + scan * 0.3,
      headYaw: -0.6 + scan * 0.08,
      nod: -0.36,
      leftLeg: 0.08,
      rightLeg: -0.04,
      leftKnee: 0.08,
      rightKnee: 0.04,
    },
    share,
  );
}

/** Through a hole on all fours: a hand and the other knee, and then the other two. */
export function crawl(pose: PlayerPose, stride: number, moves: number, share: number): void {
  const step = sin(stride * 1.6) * moves;
  const lift = cos(stride * 1.6) * moves;
  const lean = 1.2;
  bend(
    pose,
    {
      lean,
      // The chin up, to see where it goes; the hat has to get through as well.
      nod: 0.86,
      bob: -0.205 + abs(lift) * 0.012,
      offsetZ: 0.16,
      twist: step * 0.12,
      leftLeg: 0.12 + step * 0.42,
      rightLeg: 0.12 - step * 0.42,
      leftKnee: 1.5 + max(lift, 0) * 0.3,
      rightKnee: 1.5 + max(-lift, 0) * 0.3,
      leftArm: lean + 0.16 - step * 0.5,
      rightArm: lean + 0.16 + step * 0.5,
      leftElbow: 0.06 + max(-lift, 0) * 0.45,
      rightElbow: 0.06 + max(lift, 0) * 0.45,
      leftArmSpread: 0.06,
      rightArmSpread: 0.06,
    },
    share,
  );
}

/** Down on bent knees, both hands on a pair that lies there, and up with it; from 0 to 1. */
export function takePair(pose: PlayerPose, progress: number, share: number): void {
  const down = smoothstep(progress, 0, TAKEN[0]) * (1 - smoothstep(progress, TAKEN[1], 1));
  if (down * share <= 0) return;
  bend(
    pose,
    {
      lean: 1.06,
      nod: 0.06,
      bob: -0.165,
      offsetZ: 0.1,
      twist: 0,
      leftLeg: 1.45,
      rightLeg: 0.8,
      leftKnee: 2.1,
      rightKnee: 2.05,
    },
    down * share,
  );
  reach(pose, down * share, (side) => {
    aim(side * 0.09, 0.09, -0.36);
  });
}

/** Before the hole until the dogs look elsewhere: on one's heels, a hand on each knee, peeping. */
export function crouch(pose: PlayerPose, clock: number, share: number): void {
  const peep = sin(clock * 1.3);
  bend(
    pose,
    {
      lean: 0.52,
      nod: 0.3 + sin(clock * 2.6) * 0.04,
      headYaw: peep * 0.3,
      twist: peep * 0.06,
      bob: -0.17,
      offsetZ: 0.06,
      leftLeg: 1.45,
      rightLeg: 1.2,
      leftKnee: 2.1,
      rightKnee: 2.1,
    },
    share,
  );
  reach(pose, share, (side) => {
    aim(side * 0.14, 0.29, -0.21);
  });
}

/** Safe and quite out of breath, with both hands really on the knees. */
export function catchBreath(pose: PlayerPose, clock: number): void {
  pant(pose, clock);
  reach(pose, 1, (side) => {
    aim(side * 0.13, 0.29, -0.09);
  });
}

/** What one has fetched, held against the chest with both hands, where everybody can see it. */
export function hugSandals(pose: PlayerPose, share: number): void {
  bend(
    pose,
    {
      leftArm: 0.7,
      rightArm: 0.78,
      leftElbow: 1.36,
      rightElbow: 1.28,
      leftArmSpread: -0.24,
      rightArmSpread: -0.24,
    },
    share,
  );
}

/** Bể rồi! Both arms in the air, the head thrown back, and the legs as fast as they go. */
export function runScared(pose: PlayerPose, clock: number, share: number): void {
  const flap = sin(clock * 19) * 0.3;
  bend(
    pose,
    {
      leftArm: 0.25,
      rightArm: 0.25,
      leftElbow: 0.35 + flap * 0.4,
      rightElbow: 0.35 - flap * 0.4,
      leftArmSpread: 2.45 + flap,
      rightArmSpread: 2.45 - flap,
      lean: 0.06,
      nod: 0.16,
      headYaw: sin(clock * 5) * 0.32,
    },
    share,
  );
}

/** Hỏng rồi: both hands on the head, which goes slowly from side to side. */
export function holdHead(pose: PlayerPose, clock: number, share: number): void {
  bend(
    pose,
    {
      leftArm: 1.1,
      rightArm: 1.1,
      leftElbow: 2.15,
      rightElbow: 2.15,
      leftArmSpread: 0.95,
      rightArmSpread: 0.95,
      lean: 0.16,
      nod: -0.24,
      headYaw: sin(clock * 3) * 0.2,
      leftKnee: 0.16,
      rightKnee: 0.16,
      leftLeg: 0.1,
      rightLeg: 0.1,
      bob: -0.012,
    },
    share,
  );
}
