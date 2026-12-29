import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

const { sin, max, abs } = Math;
const { lerp, smoothstep } = MathUtils;

/** Somebody who finds something very funny. */
export interface Roar {
  /** How funny, 0 to 1. */
  readonly mirth: number;
  readonly clock: number;
  /** Everybody has their own way to laugh, and keeps it. */
  readonly seed: number;
  readonly child: boolean;
  readonly seated: boolean;
  /** Which hand has nothing in it, or both; none for whoever holds something in their arms. */
  readonly free: 'left' | 'right' | 'both' | null;
}

/**
 * Somebody has fallen into the ditch! Over whatever they were doing: some slap their thigh, some
 * laugh behind a hand, and children point at it with a stretched arm and hold their belly.
 */
export function roar(pose: PlayerPose, { mirth, clock, seed, child, seated, free }: Roar): void {
  const giggle = sin(clock * 24);
  // In gusts, with a breath in between.
  const gust = 0.45 + 0.55 * smoothstep(sin(clock * 2.6 + seed), -0.4, 0.4);
  const to = (part: keyof PlayerPose, goal: number): void => {
    pose[part] = lerp(pose[part], goal, mirth);
  };
  pose.bob += abs(giggle) * 0.012 * gust * mirth;
  if (free === null) {
    // With both arms full only the shoulders shake.
    to('lean', 0.02 + giggle * 0.04 * gust);
    to('nod', 0.16 * gust);
    return;
  }
  const hand = free === 'left' ? 'left' : 'right';
  if (child) {
    to('lean', 0.1 + 0.16 * gust + giggle * 0.03);
    to(`${hand}Arm`, 1.42 + giggle * 0.05);
    to(`${hand}Elbow`, 0.05);
    to(`${hand}ArmSpread`, -0.04);
    if (free !== 'both') return;
    to('leftArm', 0.55);
    to('leftElbow', 1.75 + giggle * 0.06);
    to('leftArmSpread', -0.3);
    return;
  }
  if (seed % 2 === 0) {
    // A hand before the mouth, and the shoulders shake.
    to('lean', 0.08 + giggle * 0.035 * gust);
    to('nod', -0.12 + giggle * 0.04 * gust);
    to(`${hand}Arm`, 1.02);
    to(`${hand}Elbow`, 2.2);
    to(`${hand}ArmSpread`, -0.2);
    return;
  }
  // Bent over with a hand on the knee, while the other one is flung up and comes down on the thigh,
  // again and again.
  const slap = max(sin(clock * 9), 0);
  to('lean', 0.62 * gust - 0.14 * (1 - gust) + giggle * 0.03);
  to('nod', 0.3 * (1 - gust) + 0.2 * gust);
  to(`${hand}Arm`, lerp(0.72, 1.55, slap));
  to(`${hand}Elbow`, lerp(0.3, 1.25, slap));
  to(`${hand}ArmSpread`, lerp(0.06, 0.62, slap));
  if (free === 'both') {
    to('leftArm', 0.78);
    to('leftElbow', 0.22);
    to('leftArmSpread', 0.16);
  }
  if (seated) return;
  for (const side of ['left', 'right'] as const) {
    to(`${side}Knee`, 0.55 * gust);
    to(`${side}Leg`, 0.36 * gust);
  }
  pose.bob -= 0.03 * gust * mirth;
}
