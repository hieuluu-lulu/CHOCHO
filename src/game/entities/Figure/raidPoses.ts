import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { sitAtEase, type SeatShape } from './seatPoses';

/** How people move who play hái trộm rau: on tiptoe, with their arms full, and found out. */

const { lerp, smoothstep } = MathUtils;
const { sin, cos, abs, max } = Math;

type Part = keyof PlayerPose;
type Bend = Readonly<Partial<Record<Part, number>>>;

/** `share` of the way from what they do to how their joints are bent here. */
function bend(pose: PlayerPose, to: Bend, share: number): void {
  for (const part of Object.keys(to) as Part[]) {
    const angle = to[part];
    if (angle !== undefined) pose[part] = lerp(pose[part], angle, share);
  }
}

/**
 * Rón rén: bent low, each knee drawn up high and the foot put down with care, both hands before
 * the chest like the paws of a mouse. `stride` is how far the legs have swung.
 */
export function tiptoe(pose: PlayerPose, stride: number, moves: number, share: number): void {
  const step = sin(stride);
  const up = cos(stride);
  const left = max(up, 0) * moves;
  const right = max(-up, 0) * moves;
  pose.leftLeg = lerp(pose.leftLeg, 0.38 + step * 0.3 * moves + left * 0.62, share);
  pose.rightLeg = lerp(pose.rightLeg, 0.38 - step * 0.3 * moves + right * 0.62, share);
  pose.leftKnee = lerp(pose.leftKnee, 0.62 + left * 0.95, share);
  pose.rightKnee = lerp(pose.rightKnee, 0.62 + right * 0.95, share);
  pose.lean = lerp(pose.lean, 0.46 + abs(step) * 0.05 * moves, share);
  pose.nod = lerp(pose.nod, 0.3, share);
  pose.bob = lerp(pose.bob, -0.05 + abs(up) * 0.03 * moves, share);
  pose.twist = lerp(pose.twist, step * 0.12 * moves, share);
  pose.headYaw += sin(stride * 0.5) * 0.4 * moves * share;
  const paw = step * 0.14 * moves;
  pose.leftArm = lerp(pose.leftArm, 1.05 + paw, share);
  pose.rightArm = lerp(pose.rightArm, 1.05 - paw, share);
  pose.leftElbow = lerp(pose.leftElbow, 1.75, share);
  pose.rightElbow = lerp(pose.rightElbow, 1.75, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 0.02, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 0.02, share);
}

/** Both arms round a load that is held against the chest. */
const HUG: Bend = {
  leftArm: 0.82,
  rightArm: 0.9,
  leftElbow: 1.18,
  rightElbow: 1.1,
  leftArmSpread: -0.2,
  rightArmSpread: -0.2,
};
export function hugLoad(pose: PlayerPose, share: number): void {
  bend(pose, HUG, share);
}

/** Khoanh tay xin lỗi: the arms folded, the head down, and a foot that draws in the dust. */
const FOLDED: Bend = {
  leftLeg: 0,
  rightLeg: 0.04,
  leftKnee: 0,
  rightKnee: 0.08,
  leftArm: 0.72,
  rightArm: 0.86,
  leftElbow: 1.42,
  rightElbow: 1.42,
  leftArmSpread: -0.62,
  rightArmSpread: -0.62,
  lean: 0.16,
  twist: 0,
  nod: -0.42,
  bob: 0,
  offsetZ: 0,
};
export function foldArms(pose: PlayerPose, share = 1): void {
  bend(pose, FOLDED, share);
}

/** Trời đất ơi: one fist on the hip, and a finger that wags over whoever has done it. */
export function wagFinger(pose: PlayerPose, clock: number, share: number): void {
  const wag = sin(clock * 11);
  bend(
    pose,
    {
      leftLeg: 0,
      rightLeg: 0,
      leftKnee: 0.04,
      rightKnee: 0.04,
      rightArm: 1.25 + wag * 0.16,
      rightElbow: 0.92 - wag * 0.22,
      rightArmSpread: 0.1 + wag * 0.1,
      leftArm: -0.35,
      leftElbow: 1.55,
      leftArmSpread: 0.85,
      lean: 0.26 + wag * 0.03,
      twist: 0.16,
      nod: -0.14 + abs(sin(clock * 5.5)) * 0.08,
    },
    share,
  );
}

/** Ngủ gật: the chin sinks onto the chest, further and further, until the head jerks up again. */
export function nodOff(pose: PlayerPose, seat: SeatShape, clock: number): void {
  sitAtEase(pose, seat, clock, 1);
  const at = (clock % 5.2) / 5.2;
  const sunk = smoothstep(at, 0.06, 0.86) * (1 - smoothstep(at, 0.9, 0.95));
  bend(
    pose,
    {
      nod: -0.12 - sunk * 0.52,
      lean: 0.04 + sunk * 0.2,
      headYaw: sin(clock * 0.6) * 0.1 + sunk * 0.16,
      twist: sunk * 0.06,
      leftArm: 0.62,
      rightArm: 0.66,
      leftElbow: 0.95,
      rightElbow: 0.95,
      leftArmSpread: -0.24,
      rightArmSpread: -0.24,
    },
    1,
  );
}

/** Both hands over the eyes, on the edge of a bed: no peeping. */
export function hideEyes(pose: PlayerPose, seat: SeatShape, clock: number): void {
  sitAtEase(pose, seat, clock, 1);
  bend(
    pose,
    {
      leftArm: 1.42,
      rightArm: 1.42,
      leftElbow: 1.95,
      rightElbow: 1.95,
      leftArmSpread: -0.34,
      rightArmSpread: -0.34,
      lean: 0.2,
      nod: -0.26,
    },
    1,
  );
}

/** Awake, or as good as: she rubs an eye with the back of her hand, and gets up from the bed. */
export function rubEyes(pose: PlayerPose, seat: SeatShape, clock: number, risen: number): void {
  sitAtEase(pose, seat, clock, 1 - smoothstep(risen, 0.62, 1));
  const rub = 1 - smoothstep(risen, 0.7, 1);
  bend(
    pose,
    {
      rightArm: 1.62 + sin(clock * 17) * 0.06,
      rightElbow: 2.02 + sin(clock * 17) * 0.09,
      rightArmSpread: -0.2,
      nod: 0.08,
      lean: 0.06,
    },
    rub,
  );
}

/** Who goes there? A hand over the eyes against the light. */
export function lookOut(pose: PlayerPose, clock: number, share: number): void {
  bend(
    pose,
    {
      rightArm: 1.7,
      rightElbow: 1.72,
      rightArmSpread: 0.24,
      leftArm: -0.3,
      leftElbow: 1.5,
      leftArmSpread: 0.8,
      lean: 0.12,
      headYaw: sin(clock * 2.1) * 0.36,
    },
    share,
  );
}

/** Đứng lại! Running, with one fist shaken in the air. */
export function shakeFist(pose: PlayerPose, clock: number, share: number): void {
  const shake = sin(clock * 15);
  bend(
    pose,
    {
      rightArm: 2.35 + shake * 0.2,
      rightElbow: 0.85 - shake * 0.25,
      rightArmSpread: 0.36,
      lean: 0.24,
      nod: 0.12,
    },
    share,
  );
}

/** Out of breath: both hands on the knees, and the whole back goes up and down. */
export function pant(pose: PlayerPose, clock: number): void {
  const breath = sin(clock * 9);
  bend(
    pose,
    {
      leftLeg: 0.42,
      rightLeg: 0.42,
      leftKnee: 0.62,
      rightKnee: 0.62,
      lean: 0.86 + breath * 0.07,
      nod: 0.34 - breath * 0.08,
      leftArm: 0.98,
      rightArm: 0.98,
      leftElbow: 0.16,
      rightElbow: 0.16,
      leftArmSpread: 0.16,
      rightArmSpread: 0.16,
      bob: -0.03 + breath * 0.006,
      offsetZ: 0.07,
    },
    1,
  );
}

/** Both hands on the belly, shaking with laughter: she was young once. */
export function laugh(pose: PlayerPose, clock: number): void {
  const shake = abs(sin(clock * 10));
  bend(
    pose,
    {
      leftArm: 0.5,
      rightArm: 0.55,
      leftElbow: 1.5,
      rightElbow: 1.45,
      leftArmSpread: -0.34,
      rightArmSpread: -0.34,
      lean: -0.14 + shake * 0.1,
      nod: 0.26 - shake * 0.12,
      bob: shake * 0.014,
    },
    1,
  );
}
