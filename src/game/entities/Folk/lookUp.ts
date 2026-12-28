import { MathUtils } from 'three';
import type { FolkTask } from '../../../data/folk';
import { wrapAngle } from '../Fauna/AnimalBody';
import type { Folk } from './Folk';
import type { FolkPose } from './folkPoses';

const { lerp } = MathUtils;
/** Who has their eyes free for what goes on in the sky. */
const AT_LEISURE: readonly FolkTask[] = ['chat', 'sit', 'stroll', 'lounge', 'play'];

/** Fireworks! Whoever has nothing better to do throws back their head, and some point at them. */
export function lookUp(folk: Folk, pose: FolkPose, x: number, z: number, share: number): void {
  if (folk.walking || folk.heed > 0.3 || !AT_LEISURE.includes(folk.placement.task)) return;
  const aside = wrapAngle(Math.atan2(folk.x - x, folk.z - z) - folk.yaw);
  // Whoever has it behind them would have to turn round for it.
  if (Math.abs(aside) > 2) return;
  const up = share * (1 - folk.heed);
  pose.headYaw = lerp(pose.headYaw, MathUtils.clamp(aside, -1.05, 1.05), up);
  pose.nod = lerp(pose.nod, 0.36 + Math.sin(folk.clock * 0.8) * 0.05, up);
  pose.lean = lerp(pose.lean, folk.seated ? pose.lean : -0.06, up);
  if (folk.placement.seed % 3 !== 0 || folk.hold !== 'none' || folk.seated) return;
  pose.rightArm = lerp(pose.rightArm, 2.35 + Math.sin(folk.clock * 5) * 0.06, up);
  pose.rightElbow = lerp(pose.rightElbow, 0.12, up);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 0.12, up);
}
