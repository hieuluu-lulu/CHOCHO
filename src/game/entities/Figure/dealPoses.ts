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
  /**
   * How far they bend down to something beside them, 0 to 1, and how far round to their right that
   * is, in radians; and whether one hand strokes whoever is there.
   */
  dip: number;
  side: number;
  stroke: number;
}

/** Both hands, or only the left one of somebody who has something else in the right one. */
export type Free = 'both' | 'left';

export function restingArms(): Arms {
  return { hold: 0, reach: 0, busy: 0, beat: 0, close: false, dip: 0, side: 0, stroke: 0 };
}

const { lerp } = MathUtils;
/** Before the chest, and stretched out over a table: clear of what lies on it. */
const HELD = { arm: 1, elbow: 1.25, spread: -0.12, close: -0.56, lean: 0.03 } as const;
const OUT = { arm: 1.95, elbow: 0.15, spread: -0.16, close: -0.42, lean: 0.3 } as const;

/** Down to something on the ground: bent forward so far, and both arms at it. */
const DOWN = { arm: 1.42, elbow: 0.12, spread: -0.1, lean: 0.8 } as const;
/** No waist turns farther than this; the arms go the rest of the way. */
const WAIST = 0.95;

/** Lays it over whatever somebody was doing: a child gives and takes with both hands. */
export function holdOut(pose: PlayerPose, arms: Readonly<Arms>, free: Free = 'both'): void {
  handOver(pose, arms, free);
  if (arms.dip > 1e-3) bendDown(pose, arms);
}

function handOver(
  pose: PlayerPose,
  { hold, reach, busy, beat, close }: Readonly<Arms>,
  free: Free,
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

/** Bends down to one side, for something that stands there; or to stroke whoever does. */
function bendDown(pose: PlayerPose, { dip, side, stroke, beat }: Readonly<Arms>): void {
  const turn = MathUtils.clamp(side, -WAIST, WAIST);
  const rest = side - turn;
  const rub = Math.sin(beat * 4.6) * 0.16 * stroke;
  pose.lean = lerp(pose.lean, DOWN.lean, dip);
  pose.twist = lerp(pose.twist, -turn, dip);
  pose.headYaw = lerp(pose.headYaw, -rest * 0.6, dip);
  pose.nod = lerp(pose.nod, 0.1, dip);
  pose.rightArm = lerp(pose.rightArm, DOWN.arm + rub, dip);
  pose.rightElbow = lerp(pose.rightElbow, DOWN.elbow, dip);
  pose.rightArmSpread = lerp(pose.rightArmSpread, DOWN.spread + rest * 0.8 + rub * 0.5, dip);
  // Whoever strokes has the other hand on their knee.
  const both = dip * (1 - stroke);
  pose.leftArm = lerp(pose.leftArm, DOWN.arm, both);
  pose.leftElbow = lerp(pose.leftElbow, DOWN.elbow, both);
  pose.leftArmSpread = lerp(pose.leftArmSpread, DOWN.spread - rest * 0.8, both);
}
