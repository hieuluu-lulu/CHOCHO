import { MathUtils } from 'three';
import { paddle } from '../Player/paddlePose';
import type { RaceDoing, RaceMoment } from '../../pastimes/race/raceDoing';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { HIP_HEIGHT, SEAT_DEPTH } from '../Player/playerRig';

/** What people do in a racing boat, and those who watch it from the bank. */

const { lerp, smoothstep } = MathUtils;
const { sin, abs, max, PI } = Math;

/** On a bench, the feet on the boards; `share` of the way there from their feet. */
export function sitInRaceBoat(pose: PlayerPose, share: number): void {
  const to = (part: keyof PlayerPose, value: number): void => {
    pose[part] = lerp(pose[part], value, share);
  };
  to('bob', SEAT_DEPTH - HIP_HEIGHT);
  to('offsetZ', 0);
  to('leftLeg', 1.5);
  to('rightLeg', 1.36);
  to('leftKnee', 1.5);
  to('rightKnee', 1.12);
  to('twist', 0);
  to('headYaw', 0);
}

/** Whoever sits on the left does everything the other way round. */
function toPort(pose: PlayerPose): void {
  [pose.leftArm, pose.rightArm] = [pose.rightArm, pose.leftArm];
  [pose.leftElbow, pose.rightElbow] = [pose.rightElbow, pose.leftElbow];
  [pose.leftArmSpread, pose.rightArmSpread] = [pose.rightArmSpread, pose.leftArmSpread];
  [pose.leftLeg, pose.rightLeg] = [pose.rightLeg, pose.leftLeg];
  [pose.leftKnee, pose.rightKnee] = [pose.rightKnee, pose.leftKnee];
  pose.twist = -pose.twist;
}

/**
 * One stroke of a race, from the hips: the whole back goes into it. `zeal` is how much; at 0 they
 * paddle home at their ease.
 */
function strokeHard(pose: PlayerPose, stroke: number, zeal: number): void {
  paddle(pose, stroke, 1);
  const reach = smoothstep(stroke, 0, 0.24) * (1 - smoothstep(stroke, 0.24, 0.66));
  const back = smoothstep(stroke, 0.4, 0.7) * (1 - smoothstep(stroke, 0.7, 1));
  pose.lean += (reach * 0.3 - back * 0.16 + 0.1) * zeal;
  pose.nod += (reach * 0.26 + 0.06) * zeal;
}

/** Dầm dựng lên: the paddle straight up before the chest, the blade over the head. */
function paddlesUp(pose: PlayerPose, clock: number, share: number): void {
  const to = (part: keyof PlayerPose, value: number): void => {
    pose[part] = lerp(pose[part], value, share);
  };
  const breath = sin(clock * 2.1) * 0.03;
  to('leftArm', 0.62);
  to('leftElbow', 1.02 + breath);
  to('leftArmSpread', -0.36);
  to('rightArm', 1.56);
  to('rightElbow', 0.86);
  to('rightArmSpread', -0.2);
  to('lean', 0.04 + breath);
}

/** Won: the paddle is held up in both fists, over and over again. */
export function cheerInBoat(pose: PlayerPose, clock: number): void {
  const pump = abs(sin(clock * 5.4));
  pose.leftArm = lerp(2.2, 2.86, pump);
  pose.rightArm = lerp(2.2, 2.86, pump);
  pose.leftElbow = pose.rightElbow = lerp(0.75, 0.1, pump);
  pose.leftArmSpread = pose.rightArmSpread = 0.16;
  pose.lean = -0.08 + sin(clock * 5.4) * 0.05;
  pose.nod = 0.22;
  pose.twist = sin(clock * 2.7) * 0.2;
  pose.bob += pump * 0.05;
}

/** Lost, and out of breath: they hang over their paddle, and their shoulders heave. */
export function slumpInBoat(pose: PlayerPose, clock: number): void {
  const pant = sin(clock * 7.2);
  pose.lean = 0.66 + pant * 0.06;
  pose.nod = -0.34 + pant * 0.05 + max(sin(clock * 0.9), 0) * 0.3;
  pose.twist = 0;
  pose.leftArm = 0.98 + pant * 0.04;
  pose.rightArm = 0.86 + pant * 0.04;
  pose.leftElbow = 0.42;
  pose.rightElbow = 0.38;
  pose.leftArmSpread = 0.04;
  pose.rightArmSpread = 0.2;
  pose.bob += pant * 0.008;
}

const lookAbout = (clock: number): number => sin(clock * 0.53) * 0.7 + sin(clock * 1.37) * 0.18;

/** Between two races: the paddle over the knees, a look about, a word to whoever sits there. */
function waitInBoat(pose: PlayerPose, clock: number): void {
  paddle(pose, 0, 1);
  pose.lean += sin(clock * 1.7) * 0.02;
  pose.nod = sin(clock * 0.8) * 0.08;
}

/**
 * At the drum in the bow, face to face with the crew: both sticks go up, and down with the beat.
 * `since` is how long ago that was, a share of the beat.
 */
export function drumInBoat(pose: PlayerPose, since: number, clock: number): void {
  const down = 1 - smoothstep(since, 0.06, 0.42);
  const up = smoothstep(since, 0.3, 0.86) * (1 - smoothstep(since, 0.92, 1));
  const [raised, struck] = [max(up, 0), max(down, smoothstep(since, 0.92, 1))];
  pose.leftArm = lerp(0.72, 2.3, raised) - struck * 0.08;
  pose.rightArm = lerp(0.72, 2.42, raised) - struck * 0.08;
  pose.leftElbow = lerp(0.42, 0.95, raised) - struck * 0.12;
  pose.rightElbow = lerp(0.42, 0.8, raised) - struck * 0.12;
  pose.leftArmSpread = pose.rightArmSpread = lerp(-0.14, 0.2, raised);
  pose.lean = lerp(0.24, -0.1, raised);
  pose.nod = lerp(-0.05, 0.2, raised);
  pose.headYaw = sin(clock * 1.1) * 0.16;
}

/** No race on: the sticks rest on the drum, and now and then they try it with a little roll. */
export function waitAtDrum(pose: PlayerPose, clock: number): void {
  const roll = smoothstep(sin(clock * 0.62), 0.55, 0.8) * 0.16;
  pose.leftArm = 0.68 + sin(clock * 21) * roll;
  pose.rightArm = 0.68 - sin(clock * 21) * roll;
  pose.leftElbow = pose.rightElbow = 0.4;
  pose.leftArmSpread = pose.rightArmSpread = -0.1;
  pose.lean = 0.18;
  pose.headYaw = sin(clock * 0.47) * 0.55;
}

/**
 * Lái: astride on the boards in the stern, sideways to the boat, both hands on the oar before the
 * chest and the eyes ahead over the left shoulder. `bend` is how hard the boat has to come round.
 */
export function steer(pose: PlayerPose, clock: number, bend: number): void {
  const sway = sin(clock * 1.3);
  pose.leftLeg = 0.12;
  pose.rightLeg = 0.02;
  pose.leftKnee = 0.24 + bend * 0.22;
  pose.rightKnee = 0.2 + bend * 0.1;
  pose.bob = -0.018 - bend * 0.03;
  pose.leftArm = 1.28 + sway * 0.05 + bend * 0.22;
  pose.rightArm = 1.12 - sway * 0.05 - bend * 0.2;
  pose.leftElbow = 0.42 - bend * 0.2;
  pose.rightElbow = 0.5 + bend * 0.4;
  pose.leftArmSpread = 0.2;
  pose.rightArmSpread = 0.2;
  pose.lean = 0.08 + bend * 0.2;
  pose.twist = -0.1 + sway * 0.05 - bend * 0.16;
  pose.headYaw = 1.05;
}

/** Up with one arm: hello to the other boat, or to the people on the bank. */
export function hailFromBoat(pose: PlayerPose, clock: number, side: -1 | 1): void {
  const [arm, elbow, spread] =
    side < 0
      ? (['leftArm', 'leftElbow', 'leftArmSpread'] as const)
      : (['rightArm', 'rightElbow', 'rightArmSpread'] as const);
  pose[arm] = 0.3;
  pose[elbow] = 0.3;
  pose[spread] = 2.5 + sin(clock * 10.5) * 0.3;
}

/** How long one takes to scoop the river up with a nón and fling it at the boats. */
export const SPLASH_TIME = 1.35;
/** At this share of it the water leaves the hat. */
export const FLINGS_AT = 0.56;

/** Té nước bằng nón: down with the hat in both hands, and up with it. `share` of one throw. */
export function splashWithHat(pose: PlayerPose, share: number, zeal: number): void {
  const down = smoothstep(share, 0, 0.3) * (1 - smoothstep(share, 0.42, FLINGS_AT));
  const up = smoothstep(share, 0.44, FLINGS_AT + 0.06) * (1 - smoothstep(share, 0.76, 1));
  const arm = lerp(lerp(0.75, 0.42, down), 2.05, up);
  pose.leftArm = pose.rightArm = lerp(0.7, arm, zeal);
  pose.leftElbow = pose.rightElbow = lerp(0.85, lerp(lerp(0.8, 0.12, down), 0.35, up), zeal);
  pose.leftArmSpread = pose.rightArmSpread = -0.14;
  pose.lean = lerp(0, lerp(0.86 * down, -0.2, up), zeal);
  pose.nod = lerp(0, 0.3 * down, zeal);
  pose.leftLeg = 0.42 * down * zeal;
  pose.rightLeg = 0.3 * down * zeal;
  pose.leftKnee = 0.86 * down * zeal;
  pose.rightKnee = 0.72 * down * zeal;
  pose.bob = (-0.075 * down + 0.05 * up) * zeal;
}

/** Waves the nón overhead; with nothing to cheer for they fan themselves with it. */
export function waveHat(pose: PlayerPose, clock: number, zeal: number): void {
  const swing = sin(clock * 8.2);
  const fan = sin(clock * 5.2) * 0.16;
  pose.rightArm = lerp(0.82, 0.35, zeal);
  pose.rightElbow = lerp(1.62 + fan, 0.3 + swing * 0.16, zeal);
  pose.rightArmSpread = lerp(0.12, 2.62 + swing * 0.34, zeal);
  pose.leftArm = lerp(-0.2, 0.3, zeal);
  pose.leftElbow = lerp(1.3, 0.9, zeal);
  pose.leftArmSpread = lerp(0.62, 1.2 + swing * 0.12, zeal);
  pose.lean = lerp(0, -0.06, zeal);
  pose.nod = 0.1 * zeal;
  pose.bob = abs(sin(clock * 4.1)) * 0.05 * zeal;
}

/** Claps before the chest, and bobs along with it. */
export function clapHands(pose: PlayerPose, clock: number, zeal: number): void {
  if (zeal < 0.08) return;
  const apart = abs(sin(clock * 9.4));
  pose.leftArm = lerp(pose.leftArm, 1.12, zeal);
  pose.rightArm = lerp(pose.rightArm, 1.12, zeal);
  pose.leftElbow = lerp(pose.leftElbow, 0.95, zeal);
  pose.rightElbow = lerp(pose.rightElbow, 0.95, zeal);
  pose.leftArmSpread = lerp(pose.leftArmSpread, -0.42 + apart * 0.42, zeal);
  pose.rightArmSpread = lerp(pose.rightArmSpread, -0.42 + apart * 0.42, zeal);
  pose.nod = lerp(pose.nod, sin(clock * 4.7) * 0.1, zeal);
  pose.bob = abs(sin(clock * PI)) * 0.02 * zeal;
}

/** How hard they pull: in a race, and on the way home. */
const ZEAL: Readonly<Partial<Record<RaceDoing, number>>> = { rows: 1, home: 0.15 };
/** They turn their heads to the other boat. */
const LOOKS_OVER = 0.95;

/**
 * Whoever sits on a bench with a paddle: the crews of the village, the player, and friends. The
 * pose is one of somebody who stands upright. `stroke` is how far theirs is, from 0 to 1.
 */
export function crewPose(
  pose: PlayerPose,
  { doing, port, across }: RaceMoment,
  stroke: number,
  clock: number,
): void {
  switch (doing) {
    case 'rows':
    case 'home':
      strokeHard(pose, stroke, ZEAL[doing] ?? 0);
      break;
    case 'up':
      paddlesUp(pose, clock, 1);
      break;
    case 'greets':
      // A salute with the paddle, as from boat to boat.
      paddlesUp(pose, clock, 1);
      pose.lean += max(sin(clock * 2.6), 0) * 0.26;
      break;
    case 'cheers':
      cheerInBoat(pose, clock);
      break;
    case 'slumps':
      slumpInBoat(pose, clock);
      break;
    case 'rests':
      waitInBoat(pose, clock);
  }
  sitInRaceBoat(pose, 1);
  if (port) toPort(pose);
  if (doing === 'greets') pose.headYaw = across * LOOKS_OVER;
  else if (doing === 'rests') pose.headYaw = lookAbout(clock);
}
