import { BoxGeometry, MathUtils } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';
import type { PlayerPose } from '../Player/PlayerAnimator';

const { lerp, smoothstep } = MathUtils;
/** Seconds from one stroke to the next, and the share of them in which the hoe goes up. */
const STROKE = { time: 1.9, up: 0.62 } as const;
/** Every so often they straighten their back, and wipe the brow for so long. */
const REST = { every: 19, long: 3.8 } as const;
/** How far forwards the forearm points when the blade is in the ground, from straight down. */
const LEVEL = 0.82;
/** From the right hand to the blade, and to the other end of the handle. */
const [REACH, ABOVE] = [0.78, 0.36];
/** With the handle over the shoulder: on the way home, or to have a word with somebody. */
const SHOULDERED = { rightArm: 0.55, rightElbow: 2.05, rightArmSpread: 0.12 } as const;

/** Cuốc: a broad blade at the end of a long handle, drawn towards the feet. The hand is at 0. */
export function createHoe(): ColoredPart[] {
  return [
    { geometry: tube([0, ABOVE, 0], [0, -REACH, 0], 0.017, 6), color: PALETTE.bambooOld },
    {
      geometry: new BoxGeometry(0.19, 0.022, 0.25).rotateX(0.18).translate(0, -REACH + 0.02, 0.12),
      color: PALETTE.steel,
    },
    {
      geometry: new BoxGeometry(0.06, 0.06, 0.07).translate(0, -REACH + 0.02, 0),
      color: PALETTE.woodDark,
    },
  ];
}

/** Digs with it, or shoulders it. `work` is how much of the pose is work, 0 to 1. */
export function hoe(pose: PlayerPose, clock: number, work: number): void {
  Object.assign(pose, SHOULDERED);
  if (work <= 0) return;
  const at = (clock / STROKE.time) % 1;
  // Up against its weight, and down with it.
  const raised =
    at < STROKE.up
      ? smoothstep(at, 0, STROKE.up)
      : 1 - smoothstep(at, STROKE.up, STROKE.up + 0.2) ** 2;
  const pause = clock % REST.every;
  const rest = smoothstep(pause, 0, 0.6) * (1 - smoothstep(pause, REST.long - 0.7, REST.long));
  const swing = raised * (1 - rest);
  const to = (part: keyof PlayerPose, digging: number, resting: number): void => {
    pose[part] = lerp(pose[part], lerp(digging, resting, rest), work);
  };
  const lean = 0.5 - swing * 0.42;
  const arm = 0.95 + swing * 1.05;
  to('lean', lean, 0);
  to('nod', -0.2 + swing * 0.1, 0);
  to('offsetZ', 0.06 - swing * 0.05, 0);
  to('leftLeg', 0.34, 0.05);
  to('leftKnee', 0.36 - swing * 0.2, 0);
  to('rightLeg', -0.34, -0.05);
  to('rightKnee', 0.16, 0);
  to('rightArm', arm, SHOULDERED.rightArm);
  to('rightElbow', lerp(LEVEL + lean - arm, 1.15, swing), SHOULDERED.rightElbow);
  to('rightArmSpread', -0.1, SHOULDERED.rightArmSpread);
  // The other hand holds the handle farther down, until it wipes the brow.
  to('leftArm', 1.2 + swing * 0.85, 2.3);
  to('leftElbow', 0.24 + swing * 0.7, 1.8);
  to('leftArmSpread', -0.4, -0.1 + Math.sin(clock * 5) * 0.12);
}
