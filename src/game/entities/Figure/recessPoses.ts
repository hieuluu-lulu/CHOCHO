import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { bend } from './schoolPoses';

/** What the children do in the yard. Each of these sets the limbs of a pose. */

const { lerp, smoothstep } = MathUtils;
const { sin, cos, abs, max, PI } = Math;

/** Quay dây: the arm goes round with the rope, `angle` as it does, and the body with the arm. */
export function turnRope(pose: PlayerPose, angle: number): void {
  const [up, along] = [cos(angle), sin(angle)];
  bend(pose, {
    rightArm: 1.42 + up * 0.36,
    rightElbow: 0.42 + up * 0.18,
    rightArmSpread: -0.18 + along * 0.3,
    leftArm: -0.2,
    leftElbow: 1.35,
    leftArmSpread: 0.7,
    lean: 0.03 + up * 0.04,
    twist: along * 0.08,
    leftLeg: 0.2,
    rightLeg: -0.16,
    leftKnee: 0.12,
    rightKnee: 0.1,
    nod: 0.02 + up * 0.05,
    headYaw: 0,
  });
  pose.bob += up * 0.012;
}

/** Nhảy dây: both feet up under them as the rope comes round; `lift` is how high, 0 to 1. */
export function skipRope(pose: PlayerPose, lift: number, clock: number): void {
  bend(pose, {
    leftLeg: 0.18 + lift * 0.5,
    rightLeg: 0.12 + lift * 0.42,
    leftKnee: 0.32 + lift * 0.78,
    rightKnee: 0.26 + lift * 0.86,
    leftArm: 0.35 + lift * 0.3,
    rightArm: 0.35 + lift * 0.3,
    leftElbow: 1.3,
    rightElbow: 1.3,
    leftArmSpread: 0.35 + lift * 0.45,
    rightArmSpread: 0.35 + lift * 0.45,
    lean: 0.05,
    nod: 0.05,
    headYaw: sin(clock * 0.9) * 0.22,
    bob: -0.03 + lift * 0.27,
  });
}

/** On one leg, the other one drawn up behind, arms out for balance; or down on `both`. */
export function hopAlong(
  pose: PlayerPose,
  lift: number,
  both: boolean,
  clock: number,
  share = 1,
): void {
  const wobble = sin(clock * 9) * 0.12;
  bend(
    pose,
    {
      leftLeg: 0.08 + lift * 0.2,
      leftKnee: 0.26 + lift * 0.3,
      rightLeg: both ? 0.08 + lift * 0.2 : 0.34,
      rightKnee: both ? 0.26 + lift * 0.3 : 1.62,
      leftArm: 0.24,
      rightArm: 0.24,
      leftElbow: 0.3,
      rightElbow: 0.3,
      leftArmSpread: 1.05 + wobble + lift * 0.3,
      rightArmSpread: 1.05 - wobble + lift * 0.3,
      lean: 0.14,
      twist: wobble * 0.4,
      nod: -0.14,
      bob: -0.03 + lift * 0.2,
    },
    share,
  );
}

/** Whoever waits for their turn claps and leans aside to see how it goes. */
export function cheerOn(pose: PlayerPose, clock: number): void {
  const claps = smoothstep(sin(clock * 0.8), 0, 0.3);
  const open = abs(sin(clock * 8));
  bend(
    pose,
    {
      ...{ leftArm: 1.25, rightArm: 1.25, leftElbow: 0.85, rightElbow: 0.85 },
      ...{ leftArmSpread: -0.5 + open * 0.38, rightArmSpread: -0.5 + open * 0.38 },
    },
    claps,
  );
  pose.twist = sin(clock * 0.8) * 0.12;
  pose.headYaw = sin(clock * 0.8 + 1) * 0.3;
  pose.bob += abs(sin(clock * 4)) * 0.02 * claps;
}

/** Đá cầu: the inside of the right foot comes up before the other knee. */
export function kickShuttle(pose: PlayerPose, kick: number, clock: number): void {
  const ready = sin(clock * 3.4);
  bend(pose, {
    leftLeg: 0.06,
    leftKnee: 0.16 + kick * 0.06,
    rightLeg: 0.08 + kick * 1.12,
    rightKnee: 0.18 + kick * 1.18,
    leftArm: 0.35,
    rightArm: 0.35 - kick * 0.5,
    leftElbow: 0.8,
    rightElbow: 0.6,
    leftArmSpread: 0.42 + kick * 0.7,
    rightArmSpread: 0.42 + kick * 0.6,
    lean: 0.1 - kick * 0.16,
    twist: kick * 0.2,
    nod: lerp(0.16, -0.3, kick),
    headYaw: ready * 0.12,
  });
  pose.bob += ready * 0.012 + kick * 0.02;
}

/** It lies there: down with a straight arm, and up with it. */
export function pickUp(pose: PlayerPose, stoop: number): void {
  bend(
    pose,
    {
      lean: 1.05,
      nod: 0.1,
      leftLeg: 0.62,
      rightLeg: 0.35,
      leftKnee: 0.95,
      rightKnee: 0.8,
      rightArm: 1.35,
      rightElbow: 0.1,
      rightArmSpread: 0,
      leftArm: 0.7,
      leftElbow: 0.9,
      bob: -0.13,
      offsetZ: 0.08,
    },
    stoop,
  );
}

/** Bắn bi: on their haunches, and the thumb lets fly; `flick` goes from 0 through 1 and back. */
export function shootMarble(pose: PlayerPose, aims: number, flick: number, clock: number): void {
  bend(pose, {
    bob: -0.235,
    offsetZ: 0.03,
    leftLeg: 1.86,
    rightLeg: 1.62,
    leftKnee: 2.2,
    rightKnee: 2.16,
    lean: 0.44 + aims * 0.24,
    nod: -0.06 + sin(clock * 1.7) * 0.05,
    leftArm: 0.86,
    leftElbow: 0.72,
    leftArmSpread: -0.1,
    rightArm: lerp(0.86, 1.24, aims) + flick * 0.2,
    rightElbow: lerp(0.8, 0.5, aims) - flick * 0.3,
    rightArmSpread: 0.04,
    headYaw: (1 - aims) * sin(clock * 0.9) * 0.25,
    twist: aims * 0.1,
  });
}

/** Both hands over the eyes: năm, mười, mười lăm. */
export function coverEyes(pose: PlayerPose): void {
  bend(pose, {
    ...{ leftArm: 1.5, rightArm: 1.5, leftElbow: 1.9, rightElbow: 1.9 },
    ...{ leftArmSpread: -0.36, rightArmSpread: -0.36, lean: 0.16, nod: -0.16, headYaw: 0 },
  });
}

/** Chạy trốn: arms in the air for whoever is after somebody, and flying for whoever is not. */
export function runFree(pose: PlayerPose, clock: number, after: boolean): void {
  if (after) bend(pose, { leftArm: 1.45, rightArm: 1.45, leftElbow: 0.3, rightElbow: 0.3 });
  else
    bend(pose, {
      ...{ leftArmSpread: 1.2 + sin(clock * 8) * 0.2, rightArmSpread: 1.2 - sin(clock * 8) * 0.2 },
      headYaw: sin(clock * 2.2) * 0.5,
    });
  pose.lean = 0.16;
}

/** A book on the knees, and somebody beside who looks into it too. */
export function readTogether(pose: PlayerPose, holds: boolean, clock: number): void {
  const turns = smoothstep(sin(clock * 0.9), 0.9, 1);
  const beside = holds ? 0 : 1;
  bend(pose, {
    leftArm: lerp(0.8, 0.62, beside),
    rightArm: lerp(0.8, 0.62, beside) + turns * 0.12 * (1 - beside),
    leftElbow: lerp(0.92, 0.7, beside),
    rightElbow: lerp(0.92, 0.7, beside) + turns * 0.3 * (1 - beside),
    leftArmSpread: -0.14,
    rightArmSpread: -0.14,
    lean: 0.16 + beside * 0.08,
    nod: -0.24 + sin(clock * 1.3) * 0.04,
    headYaw: beside * 0.55,
  });
}

/** Thể dục giữa giờ: four exercises of eight counts each, everybody on the same beat. */
export function exercise(pose: PlayerPose, clock: number, share = 1): void {
  const count = clock * 1.35;
  const which = Math.floor(count / 8) % 4;
  const beat = sin((count % 2) * PI) ** 2;
  const side = Math.floor(count / 2) % 2 === 0 ? 1 : -1;
  const rest = { leftElbow: 0.08, rightElbow: 0.08, headYaw: 0, nod: 0.02 } as const;
  switch (which) {
    case 0:
      // Vươn thở: both arms up, and on the toes.
      bend(
        pose,
        {
          ...rest,
          ...{ leftArm: 0.1 + beat * 2.7, rightArm: 0.1 + beat * 2.7 },
          ...{ leftArmSpread: 0.16, rightArmSpread: 0.16, lean: -0.05 * beat, bob: beat * 0.03 },
        },
        share,
      );
      break;
    case 1:
      // Tay và chân: arms out to the sides, and down in the knees.
      bend(
        pose,
        {
          ...rest,
          ...{ leftArmSpread: 0.15 + beat * 1.4, rightArmSpread: 0.15 + beat * 1.4 },
          ...{ leftLeg: beat * 0.6, rightLeg: beat * 0.6, leftKnee: beat * 1.1 },
          ...{ rightKnee: beat * 1.1, bob: -0.07 * beat, lean: 0.06 },
        },
        share,
      );
      break;
    case 2:
      // Vặn mình: hands on the hips, and round to one side and the other.
      bend(
        pose,
        {
          ...{ leftArm: -0.3, rightArm: -0.3, leftElbow: 1.5, rightElbow: 1.5, nod: 0 },
          ...{ leftArmSpread: 0.8, rightArmSpread: 0.8, twist: side * beat * 0.75 },
          headYaw: side * beat * -0.2,
        },
        share,
      );
      break;
    default: {
      // Bật nhảy: a jump, and the hands clap over the head.
      const jump = max(sin((count % 1) * PI), 0);
      bend(
        pose,
        {
          ...rest,
          ...{ leftArmSpread: 0.2 + beat * 2.5, rightArmSpread: 0.2 + beat * 2.5 },
          ...{ leftArm: 0.1, rightArm: 0.1, leftKnee: (1 - jump) * 0.3, bob: jump * 0.1 },
          ...{
            rightKnee: (1 - jump) * 0.3,
            leftLeg: (1 - jump) * 0.15,
            rightLeg: (1 - jump) * 0.15,
          },
        },
        share,
      );
    }
  }
}

/** Bác bảo vệ on his stool: hands on the knees, and a nod to whoever comes by. */
export function sitByDrum(pose: PlayerPose, seat: number, clock: number): void {
  bend(pose, {
    ...{ bob: seat + 0.07 - 0.4, leftLeg: 1.38, rightLeg: 1.34, leftKnee: 1.32, rightKnee: 1.2 },
    // The stick lies across his knee.
    ...{ lean: 0.1, leftArm: 0.72, rightArm: 0.5, leftElbow: 0.62, rightElbow: 0.04 },
    ...{ leftArmSpread: 0.14, rightArmSpread: -0.12, headYaw: sin(clock * 0.36) * 0.55 },
    nod: -0.05 + sin(clock * 0.7) * 0.05,
  });
}

/** Tùng! The stick goes up over the shoulder and comes down on the skin; `up` from 0 to 1. */
export function strikeDrum(pose: PlayerPose, up: number): void {
  bend(pose, {
    rightArm: lerp(1.35, 2.3, up),
    rightElbow: lerp(0.16, 1.35, up),
    rightArmSpread: 0.08 + up * 0.16,
    leftArm: 0.2,
    leftElbow: 0.5,
    leftArmSpread: 0.3,
    twist: lerp(0.24, -0.26, up),
    lean: lerp(0.2, -0.04, up),
    leftLeg: 0.26,
    rightLeg: -0.2,
    leftKnee: 0.2,
    rightKnee: 0.12,
    nod: 0.06,
    headYaw: 0,
  });
}
