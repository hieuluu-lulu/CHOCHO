import { MathUtils } from 'three';
import { arms, bend, FIST_ON_HIP, legs, type Gesture } from './limbs';

/** Turns for whoever has an audience. */

const { lerp, smoothstep, euclideanModulo } = MathUtils;
const { sin, cos, abs, max, floor, PI } = Math;

/** Seconds from one pose of the robot to the next, and the share of them it is on the move. */
const ROBOT = { beat: 0.45, moves: 0.34 } as const;
/** Arm, elbow and spread of the left and the right, twist, head and lean, pose after pose. */
const ROBOT_POSES = [
  [1.5, 0, 0.1, 0, 1.55, 0.1, 0, 0, 0],
  [0, 1.55, 0.1, 1.5, 0, 0.1, 0.35, -0.7, 0],
  [1.5, 1.55, 1.45, -1.5, 1.55, 1.45, 0, 0.7, 0],
  [-1.5, 1.55, 1.45, 1.5, 1.55, 1.45, 0, -0.7, 0],
  [0, 1.55, 0.1, 0, 1.55, 0.1, -0.45, 0, 0.3],
  [0, 1.55, 0.1, 0, 1.55, 0.1, 0.45, 0, 0.3],
] as const;
const ROBOT_JOINTS = [
  ...(['leftArm', 'leftElbow', 'leftArmSpread', 'rightArm', 'rightElbow'] as const),
  ...(['rightArmSpread', 'twist', 'headYaw', 'lean'] as const),
] as const;

/** Nhảy robot: from one stiff pose to the next, with a jolt as every one of them locks. */
export const robot: Gesture = (pose, time, _share, amount) => {
  const at = time / ROBOT.beat;
  const beat = floor(at);
  const moved = smoothstep(at - beat, 0, ROBOT.moves);
  const from = ROBOT_POSES[euclideanModulo(beat - 1, ROBOT_POSES.length)] ?? ROBOT_POSES[0];
  const to = ROBOT_POSES[beat % ROBOT_POSES.length] ?? ROBOT_POSES[0];
  ROBOT_JOINTS.forEach((joint, index) => {
    const angle = lerp(from[index] ?? 0, to[index] ?? 0, moved);
    pose[joint] = lerp(pose[joint], angle, amount);
  });
  const jolt = sin(Math.min((at - beat) / (ROBOT.moves * 1.6), 1) * PI);
  const side = beat % 2;
  bend(
    pose,
    {
      ...{ leftLeg: side * 0.3 * jolt, leftKnee: side * 0.7 * jolt + 0.04 },
      ...{ rightLeg: (1 - side) * 0.3 * jolt, rightKnee: (1 - side) * 0.7 * jolt + 0.04 },
      ...{ bob: -0.015 * jolt, nod: 0 },
    },
    amount,
  );
};

/** Seconds for each figure of the duck dance: beak, wings, tail, and clapping. */
const FIGURE = 1.6;

/** Con vịt: the beak goes quack, the wings flap, the tail wags, and four claps. */
export const duck: Gesture = (pose, time, _share, amount) => {
  const figure = floor(time / FIGURE) % 4;
  const beat = abs(sin(time * PI * 2.5));
  const waddle = sin(time * PI * 2.5);
  const base = { ...legs(0.42, 0.8), bob: -0.055 + beat * 0.02, headYaw: 0, nod: 0.06 } as const;
  if (figure === 0) {
    // Quạc quạc: both hands before the mouth, opening and closing.
    bend(
      pose,
      {
        ...base,
        ...{ leftArm: 1.35 + beat * 0.24, rightArm: 1.35 - beat * 0.24 },
        ...{ leftElbow: 1.45, rightElbow: 1.45, leftArmSpread: -0.34, rightArmSpread: -0.34 },
        ...{ lean: 0.12, twist: 0 },
      },
      amount,
    );
  } else if (figure === 1) {
    // The hands in the armpits, and up and down go the wings.
    const flap = 0.55 + beat * 0.75;
    bend(pose, { ...base, ...arms(0.1, 2.2, flap), lean: 0.16, twist: 0 }, amount);
  } else if (figure === 2) {
    // Lắc đuôi: low, with the behind out and from side to side.
    bend(
      pose,
      {
        ...base,
        ...legs(0.78, 1.36),
        ...arms(-0.62, 0.3, 0.5),
        ...{ bob: -0.12, offsetZ: 0.05, lean: 0.5, twist: waddle * 0.42, nod: 0.4 },
        headYaw: -waddle * 0.3,
      },
      amount,
    );
  } else {
    bend(pose, { ...base, ...arms(1.05, 1.2, lerp(-0.5, -0.05, beat)), lean: 0, twist: 0 }, amount);
  }
};

/** Múa võ: the ready stance, a punch with each fist, a high kick, and the crane to finish. */
export const kungFu: Gesture = (pose, time, share, amount) => {
  const stance = { ...legs(0.62, 1.1), bob: -0.1, nod: 0.04, headYaw: 0 } as const;
  if (share < 0.5) {
    // Đấm trái, đấm phải: one fist shoots out as the other is drawn back to the hip.
    const punch = smoothstep(abs(sin(time * PI * 1.25)), 0.35, 0.9);
    const left = floor(time * 1.25) % 2 === 0;
    const [out, back] = [1.55 * punch - 0.45 * (1 - punch), -0.45];
    const [bent, tight] = [lerp(1.9, 0.02, punch), 1.9];
    bend(
      pose,
      {
        ...stance,
        ...{ leftArm: left ? out : back, rightArm: left ? back : out },
        ...{ leftElbow: left ? bent : tight, rightElbow: left ? tight : bent },
        ...{ leftArmSpread: 0.12, rightArmSpread: 0.12 },
        ...{ lean: 0.1, twist: (left ? -1 : 1) * 0.42 * punch },
      },
      amount,
    );
  } else if (share < 0.7) {
    const kick = max(sin(((share - 0.5) / 0.2) * PI), 0);
    bend(
      pose,
      {
        ...{ leftLeg: -0.1, leftKnee: 0.14, rightLeg: 1.75 * kick, rightKnee: 0.9 * (1 - kick) },
        ...{ leftArm: 0.9, rightArm: -0.5, leftElbow: 1.5, rightElbow: 1.2 },
        ...{ leftArmSpread: 0.2, rightArmSpread: 0.5, lean: -0.34 * kick, twist: 0.3 * kick },
        ...{ nod: 0.12, headYaw: 0, bob: 0 },
      },
      amount,
    );
  } else {
    // Thế hạc: on one leg, both wings spread, the hands hanging from them.
    const sway = cos(time * 3) * 0.05;
    bend(
      pose,
      {
        ...{ leftLeg: 0, leftKnee: 0.06, rightLeg: 1.35, rightKnee: 1.75 },
        ...{ leftArm: 0.5, rightArm: 0.5, leftElbow: 0.35, rightElbow: 0.35 },
        ...{ leftArmSpread: 2 + sway, rightArmSpread: 2 - sway },
        ...{ lean: 0.04, twist: sway, nod: 0.1, headYaw: 0.2, bob: 0.01 },
      },
      amount,
    );
  }
};

/** Hai ngón: two fingers beside the ear, a fist on the hip, and the head on one side of it. */
export const peace: Gesture = (pose, time, _share, amount) => {
  const bounce = abs(sin(time * 4)) * max(1 - time * 1.4, 0);
  const sway = sin(time * 2.2) * 0.02;
  bend(
    pose,
    {
      ...FIST_ON_HIP,
      ...{ rightArm: 1.8, rightElbow: 1 + sway, rightArmSpread: 0.9 },
      ...{ leftLeg: 0.1, leftKnee: 0.16, rightLeg: -0.03, rightKnee: 0.03 },
      ...{ lean: 0.05, twist: 0.13 + sway, headYaw: -0.13, nod: 0.07, bob: bounce * 0.03 },
    },
    amount,
  );
};
