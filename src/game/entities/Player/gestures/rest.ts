import { lie } from '../../Figure/sleepPoses';
import { arms, bend, legs, type Gesture } from './limbs';

/** How whoever has nothing to do sits, lies or stands about. */

const { sin } = Math;

/** Ngồi xổm: on their haunches with the arms over the knees, rocking a little, looking about. */
export const squat: Gesture = (pose, time, _share, amount) => {
  bend(
    pose,
    {
      ...legs(1.86, 2.22),
      ...arms(1.12, 0.24, 0.02),
      ...{ bob: -0.232 + sin(time * 1.6) * 0.006, offsetZ: 0.05, lean: 0.24, twist: 0 },
      ...{ nod: 0.14 + sin(time * 0.9) * 0.05, headYaw: sin(time * 0.55) * 0.5 },
      rightElbow: 0.24 + sin(time * 2.4) * 0.06,
    },
    amount,
  );
};

/** Ngồi bệt: the legs stretched out, leaning back on both hands, and the toes go to and fro. */
export const sitBack: Gesture = (pose, time, _share, amount) => {
  bend(
    pose,
    {
      ...{ bob: -0.31, offsetZ: 0.06, lean: -0.34, twist: 0 },
      ...{ leftLeg: 1.5, rightLeg: 1.62, leftKnee: 0.06, rightKnee: 0.34 + sin(time * 2.2) * 0.1 },
      ...arms(-1.02, 0.06, 0.34),
      ...{ nod: 0.2 + sin(time * 0.7) * 0.06, headYaw: sin(time * 0.42) * 0.42 },
    },
    amount,
  );
};

/** Ngồi bó gối: small, the arms round the shins and the chin on the knees, rocking. */
export const hugKnees: Gesture = (pose, time, _share, amount) => {
  const rock = sin(time * 1.5);
  bend(
    pose,
    {
      ...{ bob: -0.295, offsetZ: 0.06, lean: 0.26 + rock * 0.05, twist: 0 },
      ...legs(2.26 + rock * 0.03, 1.98),
      ...arms(1.32, 0.62, -0.3),
      ...{ nod: 0.02 + rock * 0.03, headYaw: sin(time * 0.36) * 0.3 },
    },
    amount,
  );
};

/** The head is larger than the back: so much is the back raised for it to lie on the ground. */
const RAISED = 0.27;

/** Nằm ngắm mây: on their back, the hands under the head, one leg over the other and swinging. */
export const gaze: Gesture = (pose, time, _share, amount) => {
  lie(pose, time, amount);
  bend(
    pose,
    {
      ...arms(2.55, 1.75, 0.52),
      ...{
        tilt: Math.PI / 2 - RAISED,
        leftLeg: 0.86 + RAISED,
        leftKnee: 1.62,
        rightLeg: 1.16 + RAISED,
        rightKnee: 0.86 + sin(time * 2.4) * 0.22,
      },
      ...{ nod: 0.06, headYaw: sin(time * 0.4) * 0.22 },
    },
    amount,
  );
};

/** Chống nạnh: both fists on the hips, the chest out, and a foot that taps. */
export const akimbo: Gesture = (pose, time, _share, amount) => {
  const tap = Math.max(sin(time * 7), 0) * (sin(time * 0.8) > -0.2 ? 1 : 0);
  bend(
    pose,
    {
      ...arms(-0.3, 1.5, 0.8),
      ...{ lean: -0.1, twist: sin(time * 0.6) * 0.1, nod: 0.08 },
      ...{ rightLeg: 0.2 + tap * 0.12, rightKnee: 0.02, leftLeg: -0.05, leftKnee: 0.04 },
      headYaw: sin(time * 0.6) * 0.45,
    },
    amount,
  );
};
