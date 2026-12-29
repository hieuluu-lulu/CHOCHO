import { MathUtils } from 'three';
import { arms, bend, between, FIST_ON_HIP, legs, type Gesture } from './limbs';

/** What somebody feels, for all to see. */

const { lerp, smoothstep } = MathUtils;
const { sin, cos, abs, max, PI } = Math;

/** Vươn vai ngáp: up on the toes with both arms to the sky, and then a hand before the yawn. */
export const stretch: Gesture = (pose, time, share, amount) => {
  const reach = between(share, 0.02, 0.24, 0.48, 0.64);
  const yawn = between(share, 0.56, 0.68, 0.9, 1);
  const quiver = sin(time * 30) * 0.02 * reach;
  bend(
    pose,
    {
      leftArm: lerp(0.1, 0.24, reach),
      rightArm: lerp(lerp(0.1, 0.24, reach), 1.5, yawn),
      leftElbow: lerp(0.25, 0.42, reach),
      rightElbow: lerp(lerp(0.25, 0.42, reach), 2.2, yawn),
      leftArmSpread: lerp(0.3, 2.72, reach) + quiver,
      rightArmSpread: lerp(lerp(0.3, 2.72, reach), -0.28, yawn) - quiver,
      lean: -0.24 * reach - 0.1 * yawn,
      nod: 0.42 * reach + 0.34 * yawn,
      twist: 0.12 * sin(share * PI * 4) * reach,
      headYaw: 0,
      bob: 0.03 * reach,
      ...legs(0, 0.02),
    },
    amount,
  );
};

/** Gãi đầu: how did that go again? One hand in the hair, the other on the hip. */
export const scratch: Gesture = (pose, time, _share, amount) => {
  const itch = sin(time * 24);
  bend(
    pose,
    {
      ...FIST_ON_HIP,
      ...{ rightArm: 2.5 + itch * 0.05, rightElbow: 1.72 + itch * 0.12, rightArmSpread: 0.42 },
      ...{ nod: -0.1, headYaw: 0.22 + sin(time * 1.7) * 0.18, lean: 0.03, twist: 0.1 },
      ...{ leftLeg: 0.04, rightLeg: 0.12, rightKnee: 0.16 },
    },
    amount,
  );
};

/** Chống cằm nghĩ: the chin in one hand and its elbow in the other; and then a finger goes up. */
export const think: Gesture = (pose, time, share, amount) => {
  const idea = between(share, 0.72, 0.78, 0.95, 1);
  bend(
    pose,
    {
      ...{ leftArm: 0.62, leftElbow: 1.5, leftArmSpread: -0.5 },
      rightArm: lerp(1.06, 1.7, idea),
      rightElbow: lerp(2.22, 1.3, idea),
      rightArmSpread: lerp(-0.26, 0.5, idea),
      nod: lerp(0.1 + sin(time * 1.4) * 0.06, 0.24, idea),
      headYaw: lerp(sin(time * 1.1) * 0.34, 0, idea),
      ...{ lean: lerp(0.05, -0.06, idea), twist: 0.08, rightLeg: 0.16, rightKnee: 0.1 },
      bob: idea * 0.03 * abs(sin(time * 9)),
    },
    amount,
  );
};

/** Mếu máo: both fists in the eyes, going round and round, and the shoulders heave. */
export const cry: Gesture = (pose, time, _share, amount) => {
  const [round, sob] = [time * 11, abs(sin(time * 5.2))];
  bend(
    pose,
    {
      ...{ leftArm: 1.62 + sin(round) * 0.05, rightArm: 1.62 - sin(round) * 0.05 },
      ...{ leftElbow: 2.26 + cos(round) * 0.05, rightElbow: 2.26 - cos(round) * 0.05 },
      ...{ leftArmSpread: -0.2, rightArmSpread: -0.2, headYaw: sin(time * 2.1) * 0.16 },
      ...{ nod: -0.2 + sob * 0.12, lean: 0.16 - sob * 0.08, twist: 0, bob: sob * 0.016 - 0.02 },
      ...legs(0.12, 0.3),
    },
    amount,
  );
};

/** Giậm chân dỗi: one foot and the other, fists down at the sides, and the head says no. */
export const stomp: Gesture = (pose, time, _share, amount) => {
  const step = sin(time * PI * 3.4);
  const [left, right] = [max(step, 0), max(-step, 0)];
  bend(
    pose,
    {
      ...{ leftLeg: left * 0.95, rightLeg: right * 0.95 },
      ...{ leftKnee: left * 1.35, rightKnee: right * 1.35 },
      ...{ leftArm: -0.2 - left * 0.3, rightArm: -0.2 - right * 0.3 },
      ...{ leftElbow: 0.3, rightElbow: 0.3, leftArmSpread: 0.48, rightArmSpread: 0.48 },
      ...{ lean: 0.14, nod: -0.06, twist: step * 0.12, headYaw: sin(time * 8) * 0.34 },
      bob: abs(step) * 0.02,
    },
    amount,
  );
};

/** Nhún vai: both palms out and up, the head to one side. Who knows? */
export const shrug: Gesture = (pose, time, share, amount) => {
  const up = between(share, 0.05, 0.25, 0.75, 1);
  bend(
    pose,
    {
      ...arms(lerp(0.1, 0.62, up), lerp(0.25, 1.32, up), lerp(0.3, 0.86, up)),
      ...{ lean: -0.08 * up, nod: 0.06 * up, headYaw: 0.34 * up * cos(time * 3) },
      ...{ bob: 0.02 * up, twist: 0, squash: -0.03 * up },
    },
    amount,
  );
};

/** Hắt xì: further and further back, out with it, and the nose wiped on the arm. */
export const sneeze: Gesture = (pose, time, share, amount) => {
  const gasp = smoothstep(share, 0, 0.42) * (1 - smoothstep(share, 0.44, 0.5));
  const burst = between(share, 0.44, 0.5, 0.58, 0.72);
  const wipe = between(share, 0.68, 0.76, 0.93, 1);
  const flutter = sin(time * 22) * 0.04 * gasp;
  bend(
    pose,
    {
      leftArm: 0.2 + gasp * 0.7 + burst * 1.3,
      rightArm: 0.2 + gasp * 0.7 + burst * 1.3 + wipe * 1.22,
      leftElbow: 0.3 + gasp * 1.1 + burst * 1.6,
      rightElbow: 0.3 + gasp * 1.1 + burst * 1.6 + wipe * (1.7 + sin(time * 14) * 0.1),
      leftArmSpread: 0.3 + gasp * 0.4 - burst * 0.55,
      rightArmSpread: 0.3 + gasp * 0.4 - burst * 0.55 - wipe * 0.5,
      lean: -0.26 * gasp + 0.72 * burst + flutter,
      nod: 0.42 * gasp - 0.42 * burst - 0.06 * wipe,
      ...{ headYaw: 0, twist: 0, bob: burst * 0.05, offsetZ: burst * 0.1 },
      ...legs(0.18 * burst, 0.34 * burst + 0.05),
    },
    amount,
  );
};

/** Run lập cập: hugging themselves, knees together, and every bit of them trembles. */
export const shiver: Gesture = (pose, time, _share, amount) => {
  const tremble = sin(time * 46);
  bend(
    pose,
    {
      ...{ leftArm: 0.82, rightArm: 0.94, leftElbow: 1.92, rightElbow: 1.78 },
      ...{ leftArmSpread: -0.44, rightArmSpread: -0.5 },
      ...{ leftLeg: 0.3 + tremble * 0.04, rightLeg: 0.3 - tremble * 0.04 },
      ...{ leftKnee: 0.58 - tremble * 0.07, rightKnee: 0.58 + tremble * 0.07 },
      ...{ lean: 0.2, nod: -0.12, twist: tremble * 0.035, headYaw: tremble * 0.05 },
      bob: -0.05 + abs(tremble) * 0.008,
    },
    amount,
  );
};
