import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** What the arms of somebody do who hands something over, or is about to take it. */
export interface Arms {
  /** How much of the arms belongs to it: held before the chest, 0 to 1. */
  hold: number;
  /** How far they are stretched out from there, 0 to 1. */
  reach: number;
  /** How busy the fingers are, counting notes or weighing something, 0 to 1; and for how long. */
  busy: number;
  beat: number;
  /** Whether both hands are on something as small as a banknote. */
  close: boolean;
}

/** Both hands, or only the left one of somebody who has something else in the right one. */
export type Free = 'both' | 'left';

export function restingArms(): Arms {
  return { hold: 0, reach: 0, busy: 0, beat: 0, close: false };
}

const { lerp } = MathUtils;
/** Before the chest, and stretched out over a table: clear of what lies on it. */
const HELD = { arm: 1, elbow: 1.25, spread: -0.12, close: -0.56, lean: 0.03 } as const;
const OUT = { arm: 1.95, elbow: 0.15, spread: -0.16, close: -0.42, lean: 0.3 } as const;

/** Lays it over whatever somebody was doing: a child gives and takes with both hands. */
export function holdOut(
  pose: PlayerPose,
  { hold, reach, busy, beat, close }: Readonly<Arms>,
  free: Free = 'both',
): void {
  const share = Math.max(hold, reach);
  if (share < 1e-3) return;
  const arm = lerp(HELD.arm, OUT.arm, reach);
  const elbow = lerp(HELD.elbow, OUT.elbow, reach);
  const spread = close ? lerp(HELD.close, OUT.close, reach) : lerp(HELD.spread, OUT.spread, reach);
  // One hand goes to and fro over the other: note by note.
  const count = Math.sin(beat * 15) * busy;
  pose.leftArm = lerp(pose.leftArm, arm, share);
  pose.leftElbow = lerp(pose.leftElbow, elbow, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, spread, share);
  if (free === 'both') {
    pose.rightArm = lerp(pose.rightArm, arm + count * 0.1 + busy * 0.08, share);
    pose.rightElbow = lerp(pose.rightElbow, elbow + count * 0.16, share);
    pose.rightArmSpread = lerp(pose.rightArmSpread, spread, share);
  }
  pose.lean = lerp(pose.lean, pose.lean * 0.4 + lerp(HELD.lean, OUT.lean, reach), share);
  // Only one hand gets farther if its shoulder comes along.
  pose.twist = lerp(pose.twist, free === 'left' ? -0.3 * reach : 0, share);
}
