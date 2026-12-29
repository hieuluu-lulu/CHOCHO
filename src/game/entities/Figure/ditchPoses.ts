import { MathUtils } from 'three';
import type { Tumbling } from '../../ditch/Tumble';
import type { PlayerPose } from '../Player/PlayerAnimator';

/**
 * How somebody falls into a ditch, sits in it, gets out and shakes the water off: té xuống mương.
 * Every pose is a whole one; whoever shows them goes from one to the next.
 */

const { sin, cos, PI, min, abs } = Math;
const { lerp, smoothstep } = MathUtils;
const TAU = PI * 2;

/** The hips of whoever sits in the water, against those of whoever stands: up to the chest in it. */
const SITTING = -0.2;
/** And of whoever has gone right under. */
const SUNK = -0.46;

function set(pose: PlayerPose, to: Partial<PlayerPose>): void {
  Object.assign(pose, REST, to);
}
const REST: PlayerPose = {
  ...{ leftLeg: 0, rightLeg: 0, leftKnee: 0, rightKnee: 0 },
  ...{ leftArm: 0, rightArm: 0, leftElbow: 0.2, rightElbow: 0.2 },
  ...{ leftArmSpread: 0.3, rightArmSpread: 0.3, lean: 0, twist: 0, headYaw: 0 },
  ...{ nod: 0, tilt: 0, bob: 0, offsetZ: 0, squash: 0 },
};

/** Poses somebody at one moment of a fall; it sets every joint. */
export function tumble(pose: PlayerPose, who: Tumbling): void {
  switch (who.phase) {
    case 'teeter':
      teeter(pose, who);
      break;
    case 'drop':
      if (who.style === 'belly') flop(pose, who.share);
      else slide(pose, who);
      break;
    case 'fling':
      if (who.style === 'dive') dive(pose, who.share);
      else somersault(pose, who.share);
      break;
    case 'under':
      under(pose, who);
      break;
    case 'sit':
      sit(pose, who);
      break;
    case 'climb':
      climb(pose, who.share);
      break;
    case 'hauled':
      beHauled(pose, who.share);
      break;
    case 'drip':
      drip(pose, who);
      break;
  }
}

/** Ối ối ối! On the very edge, both arms going round like mills, and one foot in the air. */
function teeter(pose: PlayerPose, { share, time, style, side }: Tumbling): void {
  const mill = time * 21;
  // Forward, back again, and then too far.
  const sway = sin(share * PI * 2.4) * 0.3;
  const gone = smoothstep(share, 0.62, 1);
  const falls = style === 'belly' ? -0.62 : 0.5;
  set(pose, {
    leftArm: mill,
    rightArm: mill + PI,
    leftElbow: 0.12,
    rightElbow: 0.12,
    leftArmSpread: 0.75,
    rightArmSpread: 0.75,
    lean: sway * 0.9 + 0.12,
    tilt: falls * gone * 0.6,
    twist: sway * 0.4 * side,
    nod: -0.3 * (1 - gone) + 0.2 * gone,
    bob: -0.03,
  });
  const [up, down] = side > 0 ? (['left', 'right'] as const) : (['right', 'left'] as const);
  pose[`${up}Leg`] = 0.35 + 0.75 * smoothstep(share, 0.2, 0.8);
  pose[`${up}Knee`] = 0.95 - 0.5 * gone;
  pose[`${down}Leg`] = -0.1 + 0.5 * gone;
  pose[`${down}Knee`] = 0.42;
}

/** The feet go first, up into the air, and the behind after them; or all of it backwards. */
function slide(pose: PlayerPose, { share, time, style }: Tumbling): void {
  const kick = sin(time * 30) * 0.24;
  const flap = sin(time * 34) * 0.32;
  const spins = style === 'spin';
  set(pose, {
    leftLeg: lerp(0.8, 1.55, share) + kick,
    rightLeg: lerp(0.6, 1.4, share) - kick,
    leftKnee: 0.32,
    rightKnee: 0.48,
    leftArm: spins ? 0.9 : 0.3,
    rightArm: spins ? 0.9 : 0.3,
    leftArmSpread: 2.05 + flap,
    rightArmSpread: 2.05 - flap,
    lean: -0.12,
    tilt: lerp(0.35, spins ? 0.95 : 0.62, share),
    nod: 0.28,
    bob: lerp(0, -0.16, share),
  });
}

/** Face down, all fours stretched out, onto the water with a smack. */
function flop(pose: PlayerPose, share: number): void {
  set(pose, {
    leftLeg: -0.3,
    rightLeg: -0.16,
    leftKnee: 0.4,
    rightKnee: 0.24,
    leftArm: lerp(1.4, 2.6, share),
    rightArm: lerp(1.2, 2.5, share),
    leftArmSpread: 0.72,
    rightArmSpread: 0.72,
    tilt: lerp(-0.45, -1.42, smoothstep(share, 0, 0.9)),
    nod: 0.5,
    bob: lerp(0, 0.02, share),
  });
}

/** Over the handlebar, once round with the knees drawn up, and down on the behind. */
function somersault(pose: PlayerPose, share: number): void {
  const tuck = smoothstep(share, 0.08, 0.34) * (1 - smoothstep(share, 0.66, 0.96));
  set(pose, {
    leftLeg: lerp(0.9, 1.9, tuck) + 0.4 * smoothstep(share, 0.7, 1),
    rightLeg: lerp(0.7, 1.8, tuck) + 0.4 * smoothstep(share, 0.7, 1),
    leftKnee: lerp(0.5, 1.75, tuck),
    rightKnee: lerp(0.6, 1.75, tuck),
    leftArm: lerp(1.5, 0.95, tuck),
    rightArm: lerp(1.5, 0.95, tuck),
    leftElbow: lerp(0.1, 0.7, tuck),
    rightElbow: lerp(0.1, 0.7, tuck),
    leftArmSpread: lerp(0.9, 0.2, tuck) + 0.8 * smoothstep(share, 0.72, 1),
    rightArmSpread: lerp(0.9, 0.2, tuck) + 0.8 * smoothstep(share, 0.72, 1),
    lean: 0.5 * tuck,
    tilt: -TAU * smoothstep(share, 0.02, 0.98) + 0.45 * smoothstep(share, 0.8, 1),
    nod: -0.35 * tuck,
    bob: lerp(0.2, -0.12, share),
  });
}

/** Or straight out over it like a hero who can fly, for as long as that lasts. */
function dive(pose: PlayerPose, share: number): void {
  const paddles = sin(share * 34) * 0.32 * smoothstep(share, 0.45, 0.7);
  set(pose, {
    leftLeg: -0.24 + paddles,
    rightLeg: -0.24 - paddles,
    leftKnee: 0.22 + abs(paddles),
    rightKnee: 0.22 + abs(paddles),
    leftArm: lerp(1.6, 2.92, smoothstep(share, 0, 0.3)) + paddles,
    rightArm: lerp(1.6, 2.92, smoothstep(share, 0, 0.3)) - paddles,
    leftElbow: 0.06,
    rightElbow: 0.06,
    leftArmSpread: 0.16,
    rightArmSpread: 0.16,
    tilt: lerp(-0.4, -1.72, smoothstep(share, 0, 1)),
    nod: lerp(0.62, 0.2, share),
    bob: lerp(0.2, 0, share),
  });
}

/** Gone: at most two feet that kick, and the hat, are still to be seen. */
function under(pose: PlayerPose, { share, time, style }: Tumbling): void {
  const up = smoothstep(share, 0.6, 1);
  const kick = sin(time * 32) * 0.3 * (1 - up);
  const prone = style === 'belly' || style === 'dive';
  set(pose, {
    leftLeg: lerp(prone ? -0.2 : 1.5, 1.2, up) + kick,
    rightLeg: lerp(prone ? -0.1 : 1.34, 1.2, up) - kick,
    leftKnee: 0.3 + 0.5 * up,
    rightKnee: 0.42 + 0.5 * up,
    leftArm: prone ? 2.2 : 0.8,
    rightArm: prone ? 2.2 : 0.8,
    leftArmSpread: 1.1,
    rightArmSpread: 1.1,
    tilt: lerp(prone ? -1.45 : 1.5, 0, up),
    nod: 0,
    bob: lerp(prone ? SUNK : SUNK + 0.1, SITTING, up),
  });
}

/**
 * Up to the chest in it: out they come with a gasp, spit a little fountain, shake the water out of
 * their ears, and look round for whoever has seen that. With somebody there to help they hold up a
 * hand.
 */
function sit(pose: PlayerPose, { time, awaits, side }: Tumbling): void {
  const gasp = 1 - smoothstep(time, 0.12, 0.34);
  const spit = smoothstep(time, 0.18, 0.32) * (1 - smoothstep(time, 0.6, 0.7));
  const shake = smoothstep(time, 0.62, 0.7) * (1 - smoothstep(time, 0.9, 1.02));
  const sheepish = smoothstep(time, 0.96, 1.16);
  const wag = sin(time * 38);
  set(pose, {
    leftLeg: 1.35,
    rightLeg: 1.25,
    leftKnee: 0.75,
    rightKnee: 0.95,
    leftArm: lerp(0.42, 0.2, gasp),
    rightArm: lerp(0.42, 0.2, gasp),
    leftElbow: lerp(0.5, 0.15, gasp),
    rightElbow: lerp(0.5, 0.15, gasp),
    leftArmSpread: 0.62 + gasp * 1.15 + shake * wag * 0.12,
    rightArmSpread: 0.62 + gasp * 1.15 - shake * wag * 0.12,
    lean: -0.16 * gasp - 0.14 * spit + 0.16 * shake + 0.05,
    twist: shake * wag * 0.16,
    headYaw: shake * wag * 0.62 + sheepish * sin((time - 0.96) * 2.6) * 0.6 * side,
    nod: 0.2 * gasp + 0.46 * spit - 0.12 * shake + 0.24 * sheepish,
    bob: SITTING + 0.05 * gasp + sin(time * 3.1) * 0.008,
  });
  if (!awaits) {
    // A hand goes up to the hat: how did that get there?
    pose.rightArm = lerp(pose.rightArm, 2.35, sheepish);
    pose.rightElbow = lerp(pose.rightElbow, 1.75, sheepish);
    pose.rightArmSpread = lerp(pose.rightArmSpread, 0.42 + sin(time * 17) * 0.06, sheepish);
    return;
  }
  const beg = sin(time * 9) * 0.12;
  pose.rightArm = lerp(pose.rightArm, 2.05 + beg, sheepish);
  pose.rightElbow = lerp(pose.rightElbow, 0.18, sheepish);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 0.12, sheepish);
  pose.headYaw *= 0.35;
  pose.nod += 0.2 * sheepish;
}

/** Both hands on the edge, a heave, one knee up, on all fours, and on their feet again. */
function climb(pose: PlayerPose, share: number): void {
  const reach = smoothstep(share, 0.04, 0.24);
  const heave = smoothstep(share, 0.3, 0.5);
  const kneel = smoothstep(share, 0.42, 0.62);
  const rise = smoothstep(share, 0.76, 1);
  const strain = sin(share * 60) * 0.03 * heave * (1 - rise);
  const arm = lerp(lerp(0.4, 1.72, reach), 0.72, heave);
  set(pose, {
    leftLeg: lerp(lerp(lerp(1.1, 0.15, reach), 1.95, kneel), 0, rise),
    leftKnee: lerp(lerp(lerp(0.9, 0.35, reach), 2.05, kneel), 0, rise),
    rightLeg: lerp(lerp(1, -0.35, reach), 0, rise),
    rightKnee: lerp(lerp(0.9, 0.5, reach) + kneel * 0.75, 0, rise),
    leftArm: lerp(arm, 0.15, rise) + strain,
    rightArm: lerp(arm, 0.15, rise) - strain,
    leftElbow: lerp(lerp(0.12, 0.5, heave), 0.25, rise),
    rightElbow: lerp(lerp(0.12, 0.5, heave), 0.25, rise),
    leftArmSpread: 0.26,
    rightArmSpread: 0.26,
    lean: lerp(lerp(0.3 * reach, 0.95, heave), 0.1, rise),
    nod: lerp(0.35 * reach, 0.55, heave) * (1 - rise),
    bob: lerp(lerp(SITTING, -0.04, reach), lerp(-0.16, 0, rise), kneel),
  });
}

/** By both hands: they lean back against the pull, up they come, and stumble a step. */
function beHauled(pose: PlayerPose, share: number): void {
  const up = smoothstep(share, 0.04, 0.3);
  const hop = smoothstep(share, 0.3, 0.52) * (1 - smoothstep(share, 0.62, 0.86));
  const lands = smoothstep(share, 0.68, 0.8) * (1 - smoothstep(share, 0.86, 1));
  const done = smoothstep(share, 0.78, 1);
  const arm = lerp(lerp(1.9, 1.62, up), 0.2, done);
  set(pose, {
    leftLeg: lerp(1.1, 0.12, up) + hop * 1.25,
    leftKnee: lerp(0.9, 0.3, up) + hop * 1.1,
    rightLeg: lerp(1, -0.1, up) - hop * 0.3,
    rightKnee: lerp(0.9, 0.3, up) + hop * 0.4,
    leftArm: arm,
    rightArm: arm,
    leftElbow: 0.1,
    rightElbow: 0.1,
    leftArmSpread: lerp(-0.18, 0.3, done),
    rightArmSpread: lerp(-0.18, 0.3, done),
    lean: lerp(-0.1, 0.2, up) + lands * 0.34,
    nod: 0.22 * (1 - done),
    bob: lerp(SITTING, -0.03, up) - lands * 0.07,
    squash: lands * 0.08,
  });
}

/**
 * On land again, arms held away from the wet clothes, and a look down at all of it. Then they
 * shake themselves like a puppy, or wring out their shirt; and laugh at themselves.
 */
function drip(pose: PlayerPose, { time, side }: Tumbling): void {
  const looks = 1 - smoothstep(time, 0.24, 0.36);
  const busy = smoothstep(time, 0.26, 0.36) * (1 - smoothstep(time, 0.92, 1.06));
  const laughs = smoothstep(time, 1, 1.16);
  const giggle = sin(time * 27) * laughs;
  set(pose, {
    leftArm: 0.24,
    rightArm: 0.24,
    leftElbow: 0.35,
    rightElbow: 0.35,
    leftArmSpread: 0.78,
    rightArmSpread: 0.78,
    leftLeg: 0.05,
    rightLeg: -0.03,
    leftKnee: 0.1,
    rightKnee: 0.1,
    lean: 0.1 * looks - 0.08 * laughs + giggle * 0.03,
    nod: -0.42 * looks + 0.24 * laughs + giggle * 0.04,
    bob: -0.02 + abs(giggle) * 0.012,
  });
  if (side > 0) {
    // From the head down to the seat of the shorts, each a little later than the one before.
    const wag = (late: number): number => sin(time * 41 - late) * busy;
    pose.headYaw = wag(0) * 0.7;
    pose.twist = wag(0.9) * 0.62;
    pose.lean += 0.34 * busy;
    pose.leftArmSpread += (0.5 + wag(1.4) * 0.3) * busy;
    pose.rightArmSpread += (0.5 - wag(1.4) * 0.3) * busy;
    pose.leftKnee += 0.28 * busy;
    pose.rightKnee += 0.28 * busy;
    pose.leftLeg += 0.16 * busy;
    pose.rightLeg += 0.16 * busy;
    pose.bob -= 0.035 * busy;
  } else {
    // One fist up, one down, with the hem of the shirt in between.
    const twist = sin(min(time, 1) * 15) * busy;
    pose.leftArm = lerp(pose.leftArm, 0.5 + twist * 0.14, busy);
    pose.rightArm = lerp(pose.rightArm, 0.5 - twist * 0.14, busy);
    pose.leftElbow = lerp(pose.leftElbow, 1.3 - twist * 0.2, busy);
    pose.rightElbow = lerp(pose.rightElbow, 1.3 + twist * 0.2, busy);
    pose.leftArmSpread = lerp(pose.leftArmSpread, -0.42, busy);
    pose.rightArmSpread = lerp(pose.rightArmSpread, -0.42, busy);
    pose.lean += (0.3 + twist * 0.06) * busy;
    pose.nod -= 0.3 * busy;
    pose.twist = twist * 0.12;
  }
  // The back of the head is scratched: well, that was that.
  pose.rightArm = lerp(pose.rightArm, 2.5, laughs);
  pose.rightElbow = lerp(pose.rightElbow, 2.05 + cos(time * 21) * 0.1, laughs);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 0.5, laughs);
}

/** Along the crest of a bank as if it were a rope: arms out to either side, and now and then a wobble. */
export function balance(pose: PlayerPose, clock: number): void {
  const wobble = sin(clock * 2.3) * 0.6 + sin(clock * 5.1) * 0.4;
  pose.leftArm = 0.1;
  pose.rightArm = 0.1;
  pose.leftElbow = 0.08;
  pose.rightElbow = 0.08;
  pose.leftArmSpread = 1.42 + wobble * 0.32;
  pose.rightArmSpread = 1.42 - wobble * 0.32;
  pose.twist = wobble * 0.08;
  pose.nod = -0.14;
  pose.lean = 0.06;
}

/** Nobody has come yet, and it is not so bad in there: both hands slap the water, by turns. */
export function dabble(pose: PlayerPose, clock: number): void {
  const beat = sin(clock * 9);
  pose.leftArm = 0.95 + beat * 0.42;
  pose.rightArm = 0.95 - beat * 0.42;
  pose.leftElbow = 0.35;
  pose.rightElbow = 0.35;
  pose.leftArmSpread = 0.5;
  pose.rightArmSpread = 0.5;
  pose.lean = 0.08 + abs(beat) * 0.05;
  pose.twist = beat * 0.08;
  pose.nod = 0.16;
  pose.headYaw = sin(clock * 1.3) * 0.35;
}

/**
 * On the edge of a ditch, over whatever somebody was doing: down with both hands to whoever sits in
 * there, `reach` of the way; then back with all their weight and their heels in the mud, `pull` of
 * it, until they have them out.
 */
export function pullOut(pose: PlayerPose, reach: number, pull: number, clock: number): void {
  const to = (joint: keyof PlayerPose, goal: number): void => {
    pose[joint] = lerp(pose[joint], goal, reach);
  };
  const strain = sin(clock * 31) * 0.025 * pull * (1 - pull) * 4;
  to('lean', lerp(1.02, -0.42, pull) + strain);
  to('nod', lerp(0.52, 0.1, pull));
  to('headYaw', 0);
  to('twist', strain);
  to('leftArm', lerp(1.3, 1.52, pull));
  to('rightArm', lerp(1.3, 1.52, pull));
  to('leftElbow', lerp(0.06, 0.24, pull));
  to('rightElbow', lerp(0.06, 0.24, pull));
  to('leftArmSpread', -0.14);
  to('rightArmSpread', -0.14);
  // One foot goes before the other, and the knees give; then both heels are dug in.
  to('leftLeg', lerp(0.62, 0.72, pull));
  to('leftKnee', lerp(0.92, 0.42, pull));
  to('rightLeg', lerp(-0.2, 0.5, pull));
  to('rightKnee', lerp(0.7, 0.62, pull));
  to('bob', lerp(-0.09, -0.1, pull));
}
