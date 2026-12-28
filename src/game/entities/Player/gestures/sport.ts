import { MathUtils } from 'three';
import { exercise as morningExercise, hopAlong } from '../../Figure/recessPoses';
import { arms, bend, between, legs, type Gesture } from './limbs';

/** Strength, balance and school-yard gymnastics. */

const { lerp, smoothstep } = MathUtils;
const { sin, cos, abs, max, PI } = Math;

/** Chào đội viên: heels together, and the hand up across the forehead, higher than the head. */
export const salute: Gesture = (pose, _time, share, amount) => {
  const up = between(share, 0.04, 0.16, 0.82, 0.94);
  bend(
    pose,
    {
      ...{ leftArm: 0, leftElbow: 0.02, leftArmSpread: 0.14 },
      ...{ rightArm: lerp(0, 1.86, up), rightElbow: lerp(0.02, 1.5, up) },
      rightArmSpread: lerp(0.14, 0.74, up),
      ...{ lean: -0.05, nod: 0.12, headYaw: 0, twist: 0, bob: 0.01 },
      ...legs(0, 0),
    },
    amount,
  );
};

/** Khoe bắp tay: both arms up like a champion, and then one at a time, admiring it. */
export const flex: Gesture = (pose, time, share, amount) => {
  const turn = smoothstep(share, 0.48, 0.58);
  const pump = sin(time * 9) * 0.12;
  bend(
    pose,
    {
      ...{ leftArm: lerp(1.5, -0.3, turn), rightArm: 1.5 },
      ...{ leftElbow: lerp(1.75 + pump, 1.5, turn), rightElbow: 1.85 + pump },
      ...{ leftArmSpread: lerp(1.42, 0.8, turn), rightArmSpread: 1.42 },
      ...{ lean: -0.12, twist: lerp(0.1 * sin(time * 2), 0.3, turn), nod: 0.1 },
      headYaw: lerp(0, -0.62, turn),
      ...legs(0.16, 0.3 + pump * 0.4),
      bob: -0.02,
    },
    amount,
  );
};

/** Tập thể dục giữa giờ, as in the school yard. */
export const exercise: Gesture = (pose, time, _share, amount) => {
  morningExercise(pose, time, amount);
};

/** Seconds that one goes down and up again. */
const PUSH_UP = 1.2;

/** Hít đất: down until the nose is nearly in the dust, and up; the last ones take their time. */
export const pushUp: Gesture = (pose, time, share, amount) => {
  const down = 0.5 - 0.5 * cos((time / PUSH_UP) * PI * 2);
  const weary = share * share * sin(time * 31) * 0.025;
  bend(
    pose,
    {
      tilt: -lerp(1.12, 1.33, down) + weary,
      ...{ bob: lerp(-0.165, -0.262, down), offsetZ: -0.05, lean: -0.04, twist: weary * 2 },
      ...legs(-0.04, 0.02),
      ...arms(lerp(1.2, 0.72, down), lerp(0.06, 1.7, down), lerp(0.16, 0.5, down)),
      ...{ nod: 0.62, headYaw: 0 },
    },
    amount,
  );
};

/** Lộn santô: down in the knees, over in the air as a ball, and down on both feet: ta-da! */
export const flip: Gesture = (pose, _time, share, amount) => {
  const crouch = between(share, 0, 0.14, 0.18, 0.26);
  const air = MathUtils.clamp((share - 0.2) / 0.5, 0, 1);
  const tuck = between(air, 0.02, 0.24, 0.72, 0.98);
  const land = between(share, 0.68, 0.72, 0.78, 0.92);
  const proud = between(share, 0.76, 0.84, 0.96, 1);
  const turn = smoothstep(air, 0.05, 0.95);
  // Once round is as it was: from halfway on it is counted from the other side.
  const tilt = -turn * PI * 2;
  pose.tilt = (tilt < -PI ? tilt + PI * 2 : tilt) * amount;
  bend(
    pose,
    {
      bob: sin(air * PI) * 0.62 - 0.16 * crouch - 0.12 * land,
      ...legs(1.1 * crouch + 2 * tuck + 0.9 * land, 1.9 * crouch + 2.1 * tuck + 1.6 * land),
      leftArm: lerp(1.2 * tuck - 0.8 * crouch, 0.1, proud),
      rightArm: lerp(1.2 * tuck - 0.8 * crouch, 0.1, proud),
      ...{ leftElbow: 0.3 + 0.8 * tuck, rightElbow: 0.3 + 0.8 * tuck },
      leftArmSpread: 0.3 - 0.4 * tuck + 2 * proud,
      rightArmSpread: 0.3 - 0.4 * tuck + 2 * proud,
      lean: 0.3 * crouch + 0.6 * tuck + 0.24 * land,
      ...{ nod: -0.3 * tuck + 0.2 * proud, headYaw: 0, twist: 0 },
    },
    amount,
  );
};

/** Làm máy bay: arms out, leaning into the wind, dipping one wing and the other. */
export const plane: Gesture = (pose, time, share, amount) => {
  const bank = sin(time * 2.6);
  const run = sin(time * 11);
  const fly = between(share, 0, 0.12, 0.9, 1);
  bend(
    pose,
    {
      ...{ leftArm: 0.1, rightArm: 0.1, leftElbow: 0.04, rightElbow: 0.04 },
      ...{ leftArmSpread: 1.5 + bank * 0.42, rightArmSpread: 1.5 - bank * 0.42 },
      ...{ lean: 0.4 * fly, twist: bank * 0.38, headYaw: bank * 0.3, nod: 0.3 * fly },
      ...{ leftLeg: run * 0.5, rightLeg: -run * 0.5 },
      ...{ leftKnee: 0.5 + run * 0.45, rightKnee: 0.5 - run * 0.45 },
      bob: abs(cos(time * 11)) * 0.05,
    },
    amount,
  );
};

/** Nhảy lò cò: on one leg for a while, then on the other, arms out for balance. */
export const hop: Gesture = (pose, time, share, amount) => {
  const lift = max(sin(time * PI * 2.4), 0);
  hopAlong(pose, lift, share > 0.86, time, amount);
};
