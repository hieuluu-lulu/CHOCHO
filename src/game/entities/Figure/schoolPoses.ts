import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** How children sit in class and what they do there. Each of these sets the limbs of a pose. */

const { lerp, smoothstep } = MathUtils;
const { sin, abs, max, PI } = Math;
/** Hip height, and how far below the hips one sits. */
const HIPS = 0.4;
const SEAT = 0.07;

type Part = keyof PlayerPose;
type Bend = Readonly<Partial<Record<Part, number>>>;

/** `share` of the way from what they do to how their joints are bent here. */
export function bend(pose: PlayerPose, to: Bend, share = 1): void {
  for (const part of Object.keys(to) as Part[]) {
    const angle = to[part];
    if (angle !== undefined) pose[part] = lerp(pose[part], angle, share);
  }
}

/** On a bench behind a desk, both arms on it; `seat` is how high it is in their own size. */
export function sitInClass(pose: PlayerPose, seat: number, clock: number, share: number): void {
  const breath = sin(clock * 1.7) * 0.012;
  bend(
    pose,
    {
      bob: seat + SEAT - HIPS,
      offsetZ: 0,
      leftLeg: 1.46,
      rightLeg: 1.42,
      leftKnee: 1.5,
      rightKnee: 1.42,
      lean: 0.14 + breath,
      twist: 0,
      nod: 0,
      // Khoanh tay lên bàn: one forearm over the other.
      leftArm: 0.86,
      rightArm: 0.92,
      leftElbow: 0.92,
      rightElbow: 0.86,
      leftArmSpread: -0.42,
      rightArmSpread: -0.42,
    },
    share,
  );
}

/** Chép bài: low over the notebook, and up to the board every other line. */
export function writeDown(pose: PlayerPose, clock: number, share: number): void {
  const looks = smoothstep(sin(clock * 1.15), 0.45, 0.75);
  bend(
    pose,
    {
      lean: lerp(0.36, 0.16, looks),
      nod: lerp(-0.3, 0.14, looks),
      headYaw: sin(clock * 0.8) * 0.06,
      twist: 0.08,
      rightArm: 0.98 + sin(clock * 9) * 0.03 * (1 - looks),
      rightElbow: 0.72,
      rightArmSpread: -0.16 + sin(clock * 3.1) * 0.1 * (1 - looks),
      leftArm: 0.9,
      leftElbow: 1,
      leftArmSpread: -0.4,
    },
    share,
  );
}

/** Đọc đồng thanh: the book before the face, and the whole body goes with every line. */
export function readAloud(pose: PlayerPose, clock: number, share: number): void {
  const beat = sin(clock * PI);
  bend(
    pose,
    {
      leftArm: 1.02,
      rightArm: 1.02,
      leftElbow: 1.02,
      rightElbow: 1.02,
      leftArmSpread: -0.2,
      rightArmSpread: -0.2,
      lean: 0.06 + beat * 0.05,
      nod: 0.04 + abs(sin(clock * PI * 2)) * 0.1,
      twist: beat * 0.05,
      headYaw: 0,
    },
    share,
  );
}

/**
 * Em, em cô ơi! One arm up as far as it goes, beside the head rather than behind it, and half off
 * the bench with it.
 */
export function raiseHand(pose: PlayerPose, clock: number, share: number): void {
  const eager = abs(sin(clock * 5.5));
  bend(
    pose,
    {
      rightArm: 0.3,
      rightElbow: 0.1 + eager * 0.1,
      rightArmSpread: 2.55 + sin(clock * 9) * 0.1,
      leftArm: 0.9,
      leftElbow: 1.1,
      leftArmSpread: -0.3,
      lean: 0.06,
      nod: 0.14,
      twist: -0.1,
      headYaw: 0,
    },
    share,
  );
  pose.bob += (0.03 + eager * 0.06) * share;
}

/** Up from the bench, with the legs straight between it and the desk. */
export function standInClass(pose: PlayerPose, share: number): void {
  bend(
    pose,
    {
      ...{ bob: 0, offsetZ: 0, leftLeg: 0.04, rightLeg: -0.02, leftKnee: 0, rightKnee: 0 },
      ...{ lean: 0.02, twist: 0, nod: 0.06, leftArm: 0.08, rightArm: 0.08 },
      ...{ leftElbow: 0.16, rightElbow: 0.16, leftArmSpread: 0.1, rightArmSpread: 0.1 },
    },
    share,
  );
}

/** Khoanh tay: chúng em chào anh ạ! The arms folded high, and a bow from the hips. */
export function greetWithFoldedArms(pose: PlayerPose, bow: number, share: number): void {
  bend(
    pose,
    {
      ...{ leftArm: 0.92, rightArm: 1.02, leftElbow: 1.4, rightElbow: 1.4 },
      ...{ leftArmSpread: -0.62, rightArmSpread: -0.62 },
      lean: 0.03 + bow * 0.52,
      nod: 0.08 - bow * 0.2,
    },
    share,
  );
}

/** Up it goes to say the answer: hands behind the back, and rocking on the toes. */
export function answer(pose: PlayerPose, clock: number): void {
  bend(pose, {
    ...{ leftArm: -0.5, rightArm: -0.55, leftElbow: 0.9, rightElbow: 0.95 },
    ...{ leftArmSpread: -0.2, rightArmSpread: -0.2 },
    nod: 0.12 + sin(clock * 7) * 0.05,
    twist: sin(clock * 2.3) * 0.16,
    headYaw: sin(clock * 1.4) * 0.1,
  });
  pose.bob += max(sin(clock * 4.6), 0) * 0.02;
}

/** The chin sinks onto the chest, and jerks up again. */
export function dozeInClass(pose: PlayerPose, clock: number): void {
  const at = (clock % 4.6) / 4.6;
  const sunk = smoothstep(at, 0.05, 0.84) * (1 - smoothstep(at, 0.9, 0.95));
  bend(pose, { nod: -0.1 - sunk * 0.6, lean: 0.12 + sunk * 0.3, headYaw: sunk * 0.2 });
}

/** The teacher at the board: her arm goes along the line, and jumps back to the next. */
export function writeOnBoard(pose: PlayerPose, clock: number): void {
  const line = (clock % 3.4) / 3.4;
  bend(pose, {
    rightArm: 2.12 + sin(clock * 13) * 0.05,
    rightElbow: 0.42,
    rightArmSpread: lerp(-0.32, 0.36, line),
    twist: lerp(0.1, -0.16, line),
    leftArm: 0.5,
    leftElbow: 1.5,
    leftArmSpread: -0.2,
    nod: 0.2,
    lean: 0.05,
    headYaw: lerp(0.12, -0.16, line),
  });
}

/** Hai, ba! She beats time for them with one hand, the book in the other. */
export function beatTime(pose: PlayerPose, clock: number): void {
  const beat = sin(clock * PI);
  bend(pose, {
    rightArm: 1.35 + beat * 0.28,
    rightElbow: 0.62 - beat * 0.2,
    rightArmSpread: 0.16 + sin(clock * PI * 0.5) * 0.14,
    leftArm: 0.72,
    leftElbow: 1.3,
    leftArmSpread: -0.22,
    nod: abs(beat) * 0.07,
    twist: sin(clock * 0.5) * 0.12,
    headYaw: sin(clock * 0.6) * 0.4,
  });
}

/** Mời em: an open hand towards whoever is to answer, from one row to the next. */
export function callOn(pose: PlayerPose, clock: number, settled: boolean): void {
  bend(pose, {
    rightArm: 1.42,
    rightElbow: 0.24,
    rightArmSpread: settled ? 0.1 : sin(clock * 1.6) * 0.42,
    leftArm: 0.5,
    leftElbow: 1.45,
    leftArmSpread: -0.3,
    lean: 0.08,
    nod: settled ? 0.06 + max(sin(clock * 4), 0) * -0.14 : 0.04,
    headYaw: settled ? 0 : sin(clock * 1.6) * -0.4,
  });
}

/** Watches over the yard, both hands folded before her. */
export function watchOver(pose: PlayerPose, clock: number): void {
  bend(pose, {
    ...{ leftArm: 0.42, rightArm: 0.42, leftElbow: 0.72, rightElbow: 0.72 },
    ...{ leftArmSpread: -0.42, rightArmSpread: -0.42 },
    headYaw: sin(clock * 0.5) * 0.65,
    twist: sin(clock * 0.5) * 0.1,
  });
}

/** Vào lớp ngay! Clapping her hands, and shaking her head over them. */
export function callBackIn(pose: PlayerPose, clock: number): void {
  const clap = abs(sin(clock * 7));
  const beckons = smoothstep(sin(clock * 1.3), -0.1, 0.2);
  bend(pose, {
    leftArm: 1.2,
    rightArm: lerp(1.2, 2.2 + sin(clock * 8) * 0.3, beckons),
    leftElbow: 0.8,
    rightElbow: lerp(0.8, 1.1 + sin(clock * 8) * 0.4, beckons),
    leftArmSpread: -0.5 + clap * 0.4 * (1 - beckons),
    rightArmSpread: lerp(-0.5 + clap * 0.4, 0.2, beckons),
    headYaw: sin(clock * 5.2) * 0.32,
    lean: 0.1,
    nod: -0.06,
  });
}
