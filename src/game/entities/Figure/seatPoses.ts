import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** Hip height, and how far below the hips one sits. */
const HIPS = 0.4;
const SEAT = 0.07;

/** What somebody sits on: so high, and so far behind where they would stand, in their own size. */
export interface SeatShape {
  readonly height: number;
  readonly behind: number;
}

/** At ease on a bench with a back, hands on the thighs. `share` of the way from standing. */
export function sitAtEase(
  pose: PlayerPose,
  { height, behind }: SeatShape,
  time: number,
  share: number,
): void {
  const to = (part: keyof PlayerPose, value: number): void => {
    pose[part] = MathUtils.lerp(pose[part], value, share);
  };
  const breath = Math.sin(time * 1.5) * 0.012;
  to('bob', height + SEAT - HIPS);
  to('offsetZ', behind);
  to('lean', -0.06 + breath);
  to('leftLeg', 1.44);
  to('rightLeg', 1.4);
  to('leftKnee', 1.46);
  to('rightKnee', 1.36);
  to('leftArm', 0.56);
  to('rightArm', 0.6);
  to('leftElbow', 0.72);
  to('rightElbow', 0.68);
  to('leftArmSpread', 0.12);
  to('rightArmSpread', 0.12);
}
