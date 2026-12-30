import { MathUtils } from 'three';
import type { DogPose } from './dogPose';
import { DOG_LEGS } from './dogRig';

const { lerp, smoothstep } = MathUtils;
const { segment, drop, hipZ } = DOG_LEGS;

/** How far it is over on its side, and where that leaves its legs: like a sack that ran out. */
const SIDE = {
  roll: 1.44,
  sink: 0.196,
  fore: [0.62, 0.28],
  hind: [-0.12, 0.42],
  droop: 0.34,
  /** Every so often it runs after something in its sleep: with its paws only. */
  dream: { every: 7.5, lasts: 1.5, rate: 19, twitch: 0.13 },
  breath: { rate: 1.85, belly: 0.007, lip: 0.07 },
} as const;

/** Flat out on its left side: `weight` says how far it has rolled over. */
export function flatOut(pose: DogPose, weight: number, time: number): void {
  const { roll, sink, fore, hind, droop, dream, breath } = SIDE;
  const now = time % dream.every;
  const runs = smoothstep(now, 0, 0.3) * (1 - smoothstep(now, dream.lasts - 0.3, dream.lasts));
  const twitch = Math.sin(time * dream.rate) * dream.twitch * runs;
  const swell = Math.sin(time * breath.rate);
  const set = (key: keyof DogPose, value: number): void => {
    pose[key] = lerp(pose[key], value, weight);
  };
  set('bodyRoll', roll);
  set('bodyPitch', 0);
  set('bodyLift', -sink + swell * breath.belly);
  set('frontLeftLeg', fore[0] + twitch);
  set('frontRightLeg', fore[0] - 0.24 - twitch);
  set('frontLeftKnee', fore[1] + twitch);
  set('frontRightKnee', fore[1] + 0.2 - twitch);
  set('hindLeftLeg', hind[0] + twitch);
  set('hindRightLeg', hind[0] + 0.3 - twitch);
  set('hindLeftKnee', hind[1]);
  set('hindRightKnee', hind[1] + 0.12);
  set('droop', droop);
  // It puffs through its lips with every breath out.
  set('jaw', Math.max(-swell, 0) * breath.lip);
}

/** A paw is held out for so long, out of so many seconds, and paws at the air. */
const PAW = { every: 2.9, out: 2.1, reach: 1.28, bend: 0.5, rate: 8.5, wave: 0.2 } as const;

/** Sitting, with one forepaw held out for more. */
export function stretchPaw(pose: DogPose, weight: number, time: number): void {
  const now = time % PAW.every;
  const out = smoothstep(now, 0, 0.3) * (1 - smoothstep(now, PAW.out, PAW.out + 0.3)) * weight;
  const wave = Math.sin(time * PAW.rate) * PAW.wave;
  pose.frontRightLeg = lerp(pose.frontRightLeg, PAW.reach + wave, out);
  pose.frontRightKnee = lerp(pose.frontRightKnee, PAW.bend + wave, out);
  // Its weight goes over to the other side, and its tongue goes round its nose in between.
  pose.bodyRoll += 0.06 * out;
  pose.jaw = Math.max(pose.jaw, (0.3 + 0.16 * Math.sin(time * 7)) * weight);
}

/** Standing stock-still, one forepaw off the ground. */
export function liftPaw(pose: DogPose, weight: number, time: number): void {
  const breath = Math.sin(time * 2.2) * 0.03;
  pose.frontLeftLeg = lerp(pose.frontLeftLeg, 0.62 + breath, weight);
  pose.frontLeftKnee = lerp(pose.frontLeftKnee, 1.35 + breath, weight);
  pose.bodyLift -= 0.004 * weight;
}

/** So far it gets up on its hind legs, with its knees bent, and how it keeps its balance. */
const REAR = { pitch: 1.12, bend: 0.34, sway: 0.07, rate: 5.2, beg: 9 } as const;

/** Up on its hind legs, both forepaws before its chest, and begging with them. */
export function rearUp(pose: DogPose, weight: number, time: number): void {
  const pitch = (REAR.pitch + Math.sin(time * REAR.rate) * REAR.sway) * weight;
  const bend = REAR.bend * weight;
  const [sin, cos] = [Math.sin(pitch), Math.cos(pitch)];
  // The hips stay where they are, a little lower for the bent knees.
  pose.bodyPitch += pitch;
  pose.bodyLift += drop * (cos - 1) + hipZ * sin - 2 * segment * (1 - Math.cos(bend));
  pose.bodyBack += hipZ * (1 - cos) + drop * sin;
  for (const side of ['Left', 'Right'] as const) {
    const step = Math.sin(time * REAR.rate + (side === 'Left' ? 0 : Math.PI)) * 0.1 * weight;
    pose[`hind${side}Leg`] += bend - pitch + step;
    pose[`hind${side}Knee`] += 2 * bend + step;
    const paws = Math.sin(time * REAR.beg) * 0.22;
    pose[`front${side}Leg`] = lerp(pose[`front${side}Leg`], 0.1 + paws, weight);
    pose[`front${side}Knee`] = lerp(pose[`front${side}Knee`], 1.5 + paws, weight);
  }
  pose.headPitch -= pitch * 0.72;
}

/** Something between its teeth that has to be got down. */
export function chew(pose: DogPose, weight: number, time: number): void {
  // A few quick bites, and then it swallows.
  const bites = 0.5 + 0.5 * Math.sin(time * 2.1);
  pose.jaw = Math.max(pose.jaw, (0.2 + 0.2 * Math.sin(time * 15)) * bites * weight);
  pose.headPitch += (Math.sin(time * 15) * 0.05 * bites + (1 - bites) * 0.12) * weight;
  pose.headYaw += Math.sin(time * 1.3) * 0.12 * weight;
}
