import { MathUtils } from 'three';
import type { FolkTask } from '../../../data/folk';
import { swim } from '../Figure/swimPoses';
import type { PlayerPose } from '../Player/PlayerAnimator';
import type { Folk } from './Folk';

const { sin, max, PI } = Math;
const { lerp, smoothstep } = MathUtils;

/** They have no ground under their feet, and nowhere to step aside to. */
export const AFLOAT: readonly FolkTask[] = ['swim', 'float'];
/** Strokes for each unit of a stride: somebody who swims pulls slower than they would walk. */
const STROKES = 0.12;
/** Below this depth over their feet they get up and walk. */
const STANDS = [0.62, 0.74] as const;
/** Children slap the water so often in a second, for so long, and then get their breath back. */
const SLAP = { rate: 2.6, bout: 5, rest: 3.2 } as const;
/** The ring sits this far above the hips, half under water. */
const RING = 0.1;

const slapping = ({ clock }: Pick<Folk, 'clock'>): boolean =>
  clock % (SLAP.bout + SLAP.rest) < SLAP.bout;

/** Counts how often a child has slapped the water so far; it stands still while they rest. */
export function slapOf(folk: Pick<Folk, 'clock'>): number {
  const { rate, bout, rest } = SLAP;
  const bouts = Math.floor(folk.clock / (bout + rest));
  const within = Math.min(folk.clock % (bout + rest), bout);
  return bouts * Math.floor(bout * rate) + Math.floor(within * rate);
}

/** Up to the waist in the water: both hands come down on it, again and again. */
export function splashAbout(folk: Folk, pose: PlayerPose, clock: number): void {
  const busy = slapping(folk) ? 1 - folk.heed : 0;
  const at = (clock % (SLAP.bout + SLAP.rest)) * SLAP.rate;
  const up = sin((at % 1) * PI);
  const swing = busy * up;
  pose.leftArm = lerp(0.7, 0.75 + swing * 1.5, busy);
  pose.rightArm = lerp(0.7, 0.75 + swing * 1.35, busy);
  pose.leftElbow = pose.rightElbow = 0.35 + swing * 0.5;
  pose.leftArmSpread = pose.rightArmSpread = 0.55 - swing * 0.2;
  pose.lean = 0.16 + (1 - up) * 0.12 * busy;
  pose.nod = 0.1 + swing * 0.15;
  pose.twist = sin(clock * 1.7) * 0.4 * busy;
  // Up on their toes, for joy.
  pose.bob += max(sin(at * PI), 0) * 0.05 * busy;
}

/** On their way through the deep water, or where they have stopped in it. */
export function swimAlong(folk: Folk, pose: PlayerPose, surface: number): void {
  const share = smoothstep(surface, ...STANDS);
  const prone = smoothstep(folk.pace, 0.12, 0.5) * (1 - folk.heed);
  const stroke = prone > 0.5 ? folk.stride * STROKES : folk.clock * 0.6;
  water.surface = surface;
  water.stroke = stroke;
  water.prone = prone;
  swim(pose, water, share);
}
const water = { surface: 0, stroke: 0, prone: 0, hurry: 0, under: 0, ring: 0 };

/** In a swim ring: they hang in it by the arms, lean back and paddle with their feet. */
export function drift(folk: Folk, pose: PlayerPose, clock: number, surface: number): void {
  const paddle = sin(clock * 3.1);
  pose.bob = max(surface - 0.4 - RING, 0);
  pose.tilt = 0.24 + sin(clock * 0.9) * 0.06;
  pose.nod = -0.12;
  pose.leftArm = pose.rightArm = 0.5;
  pose.leftArmSpread = 1.05 + sin(clock * 1.6) * 0.16;
  pose.rightArmSpread = 1.05 - sin(clock * 1.6 + 1) * 0.16;
  pose.leftElbow = pose.rightElbow = 0.7;
  pose.leftLeg = 0.7 + paddle * 0.35;
  pose.rightLeg = 0.7 - paddle * 0.35;
  pose.leftKnee = 0.6 - paddle * 0.3;
  pose.rightKnee = 0.6 + paddle * 0.3;
  pose.headYaw = sin(clock * 0.5 + folk.placement.seed) * 0.5;
}
