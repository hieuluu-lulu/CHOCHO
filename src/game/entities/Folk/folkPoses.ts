import { MathUtils } from 'three';
import { FEAST_BEAT } from '../../../data/feast';
import { FOLK_CONFIG, type FolkHold, type FolkTask } from '../../../data/folk';
import { holdOut } from '../Figure/dealPoses';
import { pullOut } from '../Figure/ditchPoses';
import { roar } from '../Figure/laughPoses';
import { poseForPhoto } from '../Figure/photoPoses';
import { lie, sitUp } from '../Figure/sleepPoses';
import { chantInPrayer, kneelInPrayer, standInPrayer } from '../Figure/prayerPoses';
import { createPose, type PlayerPose } from '../Player/PlayerAnimator';
import { reachFor, VOLLEY_POSTS } from '../../world/sea/volley';
import type { Folk } from './Folk';
import { AFLOAT, drift, splashAbout, swimAlong } from './bathing';
import { pullOf, RAKE_LEVEL } from './raking';
import { braveStorm, holdUmbrella } from '../Figure/stormPoses';
import { strokeOf, SWEEP } from './sweeping';
import { LEVEL, pourOf, TIP } from './watering';

/** Everybody's joints are the same. */
export type FolkPose = PlayerPose;
export const createFolkPose = createPose;

const { sin, cos, max, abs, PI } = Math;
const { lerp, smoothstep } = MathUtils;
/** Hip height and how far below the hips one sits. */
const HIPS = 0.4;
const SEAT = 0.07;
/** In water that is no deeper than this one stands up and wades. */
const WADES = 0.7;

/** Up from work for a breather: 1 for so long, once in every so many seconds. */
function breather(clock: number, every: number, long: number): number {
  const at = clock % every;
  return smoothstep(at, 0, 0.5) * (1 - smoothstep(at, long - 0.6, long));
}

/**
 * Poses somebody for what they are doing. `time` is the clock that everybody goes by who keeps to
 * the same music, and `water` is how high the sea stands over their feet, in the measures of a
 * figure that is not scaled.
 */
export function poseFolk(folk: Folk, pose: FolkPose, time = 0, water = 0): void {
  const { task } = folk.placement;
  Object.assign(pose, REST);
  pose.leftArmSpread = 0.14;
  pose.rightArmSpread = 0.14;
  // Everybody breathes.
  const breath = sin(folk.clock * 1.9);
  pose.bob = breath * 0.004;
  POSES[task](folk, pose, folk.clock, time, water);
  // Whoever walks out of the way or greets lets go of their work; on a stool the legs stay put.
  const upright = max(folk.astir, folk.seated ? 0 : folk.heed);
  // Out of the sea they wade, and on land they run like everybody else.
  const afloat = AFLOAT.includes(task) && (!folk.trip || water > WADES);
  if (upright > 0.01 && !afloat) blend(pose, folk, upright);
  const glance = BUSY.includes(task) ? lerp(0.4, 1, folk.heed) : 1;
  pose.headYaw = pose.headYaw * (1 - folk.heed) + folk.headYaw * glance;
  pose.twist = pose.twist * (1 - folk.heed) + folk.twist;
  holdOut(pose, folk.arms, IN_RIGHT_HAND.includes(folk.hold) ? 'left' : 'both');
  if (folk.hurried + folk.waiting + folk.fright > 0.01) braveStorm(pose, drenched(folk));
  if (folk.shielded > 0.01) holdUmbrella(pose, folk.clock, folk.shielded);
  if (folk.dismay > 0.01) deplore(folk, pose);
  if (folk.mirth > 0.01) roar(pose, amused(folk));
  if (folk.lent > 0.01) pullOut(pose, folk.lent, folk.pull, folk.clock);
  if (folk.anger > 0.01) threaten(folk, pose);
  if (folk.posing > 0.01) poseForPhoto(pose, sitter(folk), folk.posing, folk.glee);
  // Nobody waves in the middle of a stroke.
  if (folk.wave > 0.01 && !(task === 'swim' && folk.pace > 0.3)) {
    if (folk.placement.robe === 'monk') bow(folk, pose);
    else wave(folk, pose);
  }
}

const DRENCHED = {
  seed: 0,
  clock: 0,
  hurried: 0,
  waiting: 0,
  fright: 0,
  free: 'both' as 'left' | 'both',
};

/** What the rain does to them; the same object for everybody. */
function drenched(folk: Folk): typeof DRENCHED {
  const { clock, hurried, waiting, fright, hold, seated, placement } = folk;
  Object.assign(DRENCHED, { seed: placement.seed, clock, hurried, waiting, fright });
  DRENCHED.free = IN_RIGHT_HAND.includes(hold) ? 'left' : 'both';
  // On a stool, and at an oar, only the shoulders jump.
  if (seated) DRENCHED.fright *= 0.5;
  return DRENCHED;
}

const SITTER = {
  ...{ seed: 0, clock: 0, child: false, old: false, devout: false, seated: false },
  free: 'both' as 'left' | 'both',
};

/** Somebody before a camera; the same object for everybody. */
function sitter({ clock, hold, seated, placement }: Folk): typeof SITTER {
  const { seed, child = false, old = false, robe } = placement;
  Object.assign(SITTER, { seed, clock, child, old, seated, devout: robe !== undefined });
  SITTER.free = IN_RIGHT_HAND.includes(hold) || hold === 'bowl' ? 'left' : 'both';
  return SITTER;
}

/** All that work for nothing: a slow shake of the head, and one hand thrown up. */
function deplore({ dismay, clock }: Folk, pose: FolkPose): void {
  pose.headYaw += sin(clock * 7.5) * 0.42 * dismay;
  pose.nod = lerp(pose.nod, -0.16, dismay);
  pose.lean = lerp(pose.lean, -0.05, dismay);
  pose.leftArm = lerp(pose.leftArm, 0.62, dismay);
  pose.leftElbow = lerp(pose.leftElbow, 1.25 + sin(clock * 3.2) * 0.12, dismay);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 0.62, dismay);
}

/**
 * Hey, you there! A fist is shaken over the head, the body goes along with every word of it, and a
 * foot stamps. Whoever holds something in the right hand shakes the left one.
 */
function threaten({ anger, clock, hold, seated }: Folk, pose: FolkPose): void {
  const shake = sin(clock * 15);
  // In bursts, as one talks: a few words, a breath, and on with it.
  const words = 0.55 + 0.45 * smoothstep(sin(clock * 3.1), -0.5, 0.3);
  const free = IN_RIGHT_HAND.includes(hold) ? 'left' : 'right';
  const to = (part: keyof FolkPose, goal: number): void => {
    pose[part] = lerp(pose[part], goal, anger);
  };
  to('lean', 0.16 + shake * 0.03 * words);
  to('nod', 0.05 + shake * 0.07 * words);
  to(`${free}Arm`, 2.3 + shake * 0.26 * words);
  to(`${free}Elbow`, 0.62 - shake * 0.42 * words);
  to(`${free}ArmSpread`, 0.86);
  if (hold === 'none') {
    // The other fist is on the hip.
    to('leftArm', -0.42);
    to('leftElbow', 1.72);
    to('leftArmSpread', 0.72);
  }
  if (seated) return;
  const stamp = max(sin(clock * 6.2), 0) ** 3 * words;
  pose.leftLeg += stamp * 0.42 * anger;
  pose.leftKnee += stamp * 0.8 * anger;
}

/** How they laugh; the same object for everybody. */
const AMUSED = {
  ...{ mirth: 0, clock: 0, seed: 0, child: false, seated: false },
  free: 'both' as 'left' | 'both' | null,
};

function amused(folk: Folk): typeof AMUSED {
  const { mirth, clock, hold, seated, placement } = folk;
  Object.assign(AMUSED, { mirth, clock, seated, seed: placement.seed });
  AMUSED.child = placement.child === true;
  AMUSED.free = HUGGED.includes(hold) ? null : IN_RIGHT_HAND.includes(hold) ? 'left' : 'both';
  return AMUSED;
}

/** Held against the body with both arms, whatever the legs do. */
const HUGGED: readonly FolkHold[] = ['tray', 'sheaf', 'can'];
/** In the right hand, or steadied by it: they wave, and give and take, with the other one. */
export const IN_RIGHT_HAND: readonly FolkHold[] = [
  'sickle',
  'pole',
  'salt',
  'rake',
  'broom',
  'fan',
  'bag',
  'ladle',
  'microphone',
  'oar',
  'can',
  'weaving',
];

/** They hardly look up from what their hands are doing. */
const BUSY: readonly FolkTask[] = ['plant', 'reap', 'pick', 'rake', 'weave'];

const REST = createFolkPose();
const WALK = createFolkPose();
const PARTS = Object.keys(REST) as (keyof FolkPose)[];

const ARMS = [
  'leftArm',
  'rightArm',
  'leftElbow',
  'rightElbow',
  'leftArmSpread',
  'rightArmSpread',
] as const satisfies readonly (keyof FolkPose)[];

const LEFT_ARM = ['leftArm', 'leftElbow', 'leftArmSpread'] as const;
/** A bowl is carried level, and what has a long handle over the shoulder. */
const BOWL = { leftArm: 0.7, leftElbow: 1.2, leftArmSpread: 0.05 } as const;
const SHOULDERED: readonly FolkHold[] = ['rake', 'broom', 'oar'];
const ON_SHOULDER = { rightArm: 0.55, rightElbow: 2.05, rightArmSpread: 0.12 } as const;

/** `share` of the way from what they are doing to walking, or standing upright. */
function blend(pose: FolkPose, folk: Folk, share: number): void {
  Object.assign(WALK, REST);
  WALK.leftArmSpread = WALK.rightArmSpread = 0.2;
  stride(folk, WALK);
  if (HUGGED.includes(folk.hold)) for (const part of ARMS) WALK[part] = pose[part];
  if (folk.hold === 'bowl') for (const part of LEFT_ARM) WALK[part] = BOWL[part];
  if (SHOULDERED.includes(folk.hold)) Object.assign(WALK, ON_SHOULDER);
  for (const part of PARTS) pose[part] = lerp(pose[part], WALK[part], share);
}

/** The free hand up in the air. */
export function wave(
  { wave: share, clock, hold }: Pick<Folk, 'wave' | 'clock' | 'hold'>,
  pose: FolkPose,
): void {
  // Whoever is bent over straightens up for it.
  pose.lean = lerp(pose.lean, 0.02, share);
  pose.nod = lerp(pose.nod, 0, share);
  const spread = 2.5 + sin(clock * 11) * 0.28;
  if (IN_RIGHT_HAND.includes(hold)) {
    pose.leftArm = lerp(pose.leftArm, 0.25, share);
    pose.leftArmSpread = lerp(pose.leftArmSpread, spread, share);
    pose.leftElbow = lerp(pose.leftElbow, 0.35, share);
  } else {
    pose.rightArm = lerp(pose.rightArm, 0.25, share);
    pose.rightArmSpread = lerp(pose.rightArmSpread, spread, share);
    pose.rightElbow = lerp(pose.rightElbow, 0.35, share);
  }
}

/** Monks and novices greet with a palm before the chest, or both, and a small bow. */
function bow({ wave: share, hold }: Folk, pose: FolkPose): void {
  pose.lean = lerp(pose.lean, 0.3, share);
  pose.nod = lerp(pose.nod, -0.1, share);
  pose.leftArm = lerp(pose.leftArm, 1.05, share);
  pose.leftElbow = lerp(pose.leftElbow, 1.35, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, -0.5, share);
  if (hold !== 'none') return;
  pose.rightArm = pose.leftArm;
  pose.rightElbow = pose.leftElbow;
  pose.rightArmSpread = pose.leftArmSpread;
}

type Gait = Pick<Folk, 'stride' | 'pace'>;

function stride({ stride: at, pace }: Gait, pose: FolkPose, swing = 1): void {
  const step = sin(at);
  pose.leftLeg = step * 0.62 * pace;
  pose.rightLeg = -step * 0.62 * pace;
  pose.leftKnee = max(0, -cos(at)) * 0.75 * pace;
  pose.rightKnee = max(0, cos(at)) * 0.75 * pace;
  pose.leftArm = -step * 0.55 * pace * swing;
  pose.rightArm = step * 0.55 * pace * swing;
  pose.leftElbow = 0.25 * pace;
  pose.rightElbow = 0.25 * pace;
  pose.twist = step * 0.09 * pace;
  pose.bob += abs(cos(at)) * 0.022 * pace;
  pose.lean = 0.05 * pace;
}

type Poser = (folk: Folk, pose: FolkPose, clock: number, time: number, water: number) => void;

const POSES: Readonly<Record<FolkTask, Poser>> = {
  /** Bent from the hips: the left hand holds the seedlings, the right one sets them, one by one. */
  plant(folk, pose, clock) {
    const up = breather(clock, 17, 3.4);
    const beat = (clock * 1.05) % 1;
    const dip = sin(beat * PI) ** 2;
    const down = 1 - up;
    pose.lean = lerp(1.28 + dip * 0.1, -0.08, up);
    pose.nod = lerp(-0.35, 0, up);
    pose.leftLeg = 0.12 * down + sin(folk.stride) * 0.12;
    pose.rightLeg = 0.12 * down - sin(folk.stride) * 0.12;
    pose.leftKnee = 0.24 * down;
    pose.rightKnee = 0.24 * down;
    pose.leftArm = lerp(1.35, 0.3, up);
    pose.leftElbow = lerp(1.15, 0.5, up);
    // Over to the bunch, take a few, and down into the mud.
    pose.rightArm = lerp(1.15 + dip * 0.45, -0.35, up);
    pose.rightElbow = lerp(1.05 - dip * 0.95, 0.9, up);
    pose.rightArmSpread = lerp(-0.18 + dip * 0.3, 0.5, up);
    pose.twist = (dip - 0.5) * 0.14 * down;
    pose.offsetZ = 0.06 * down;
  },
  /** The left hand takes hold of a bunch, the right one draws the sickle through it. */
  reap(folk, pose, clock) {
    const up = breather(clock + 6, 19, 3.6);
    const beat = (clock * 0.8) % 1;
    const cut = smoothstep(beat, 0.32, 0.58) * (1 - smoothstep(beat, 0.74, 1));
    const down = 1 - up;
    pose.lean = lerp(1.02 + cut * 0.08, -0.05, up);
    pose.nod = lerp(-0.4, 0, up);
    pose.leftLeg = lerp(0.42, 0, up) + sin(folk.stride) * 0.1;
    pose.rightLeg = lerp(-0.12, 0, up);
    pose.leftKnee = lerp(0.62, 0, up);
    pose.rightKnee = lerp(0.3, 0, up);
    pose.leftArm = lerp(1.75 - cut * 0.4, 0.1, up);
    pose.leftElbow = lerp(0.2 + cut * 0.5, 0.2, up);
    pose.leftArmSpread = lerp(-0.1, 0.15, up);
    // A breather is for wiping one's brow.
    pose.rightArm = lerp(1.35 - cut * 0.35, 2.35, up);
    pose.rightElbow = lerp(0.3 + cut * 0.75, 1.75, up);
    pose.rightArmSpread = lerp(0.95 - cut * 1.05, -0.1 + sin(clock * 5) * 0.12, up);
    pose.twist = lerp(cut * 0.4 - 0.2, 0, up);
    pose.offsetZ = 0.05 * down;
  },
  /** Lifts a sheaf, turns with it and knocks the ends even. */
  bundle(_folk, pose, clock) {
    const beat = sin(clock * 1.5);
    pose.lean = 0.22 + max(beat, 0) * 0.55;
    pose.nod = -0.1;
    pose.leftArm = 0.95 + max(beat, 0) * 0.3;
    pose.rightArm = 0.95 + max(beat, 0) * 0.3;
    pose.leftElbow = 0.95;
    pose.rightElbow = 0.95;
    pose.leftArmSpread = -0.05;
    pose.rightArmSpread = -0.05;
    pose.twist = sin(clock * 0.75) * 0.5;
    pose.leftLeg = 0.1;
    pose.rightLeg = -0.1;
  },
  /** Short springy steps under the pole, one hand on it. */
  carry(folk, pose) {
    stride(folk, pose, 0.8);
    pose.bob += abs(sin(folk.stride)) * 0.03 * folk.pace;
    pose.rightArm = 1.55;
    pose.rightElbow = 1.75;
    pose.rightArmSpread = 0.1;
    pose.lean = 0.1;
  },
  /** Both hands over the hedge in turn, quick as a bird; every so often a handful goes over the shoulder. */
  pick(folk, pose, clock) {
    const at = clock % 6.5;
    const toss = smoothstep(at, 4.9, 5.4) * (1 - smoothstep(at, 5.8, 6.4));
    const beat = clock * 7.5;
    const [left, right] = [max(sin(beat), 0), max(-sin(beat), 0)];
    // Along the hedge, a little to one side and then to the other.
    const sweep = sin(clock * 0.9);
    pose.lean = 0.46 - toss * 0.36;
    // The hat stays level: whoever comes up the hill sees them from below.
    pose.nod = 0.24 - toss * 0.2;
    pose.twist = sweep * 0.2 * (1 - toss) - toss * 0.25;
    pose.leftArm = 0.92 + left * 0.24;
    pose.leftElbow = 0.62 - left * 0.3;
    pose.leftArmSpread = 0.02 - sweep * 0.2;
    pose.rightArm = lerp(0.92 + right * 0.24, 2.75, toss);
    pose.rightElbow = lerp(0.62 - right * 0.3, 1.9, toss);
    pose.rightArmSpread = lerp(0.02 + sweep * 0.2, 0.12, toss);
    pose.leftLeg = 0.06 + sin(folk.stride) * 0.12;
    pose.rightLeg = 0.06 - sin(folk.stride) * 0.12;
    pose.leftKnee = 0.1;
    pose.rightKnee = 0.1;
  },
  /** Along the furrow, the can tipped over the bed on the left and swung to and fro across it. */
  water(folk, pose, clock) {
    stride(folk, pose, 0);
    const pour = pourOf(folk);
    pose.lean = 0.06 + pour * 0.16;
    pose.twist = pour * (0.82 + sin(clock * 1.5) * 0.17);
    pose.rightArm = lerp(0.42, 0.95, pour);
    // Tipping the can is all in the forearm: upright it hangs level.
    pose.rightElbow = LEVEL - TIP * pour + pose.lean - pose.rightArm;
    pose.rightArmSpread = lerp(0.08, -0.22, pour);
    pose.leftArm = lerp(0.1, 1.12, pour);
    pose.leftElbow = lerp(0.2, 0.5, pour);
    pose.leftArmSpread = lerp(0.14, -0.42, pour);
    pose.nod = -0.2 * pour;
    pose.headYaw = 0.12 * pour;
  },
  /** Out with the board at arm's length, down on the clay, and back with the whole body. */
  rake(_folk, pose, clock) {
    const up = breather(clock, 23, 4.2);
    const pull = pullOf(clock);
    const down = 1 - up;
    pose.lean = lerp(0.52 - pull * 0.5, 0.02, up);
    pose.offsetZ = lerp(-0.07 + pull * 0.16, 0, up);
    pose.leftLeg = lerp(0.42 - pull * 0.1, 0.05, up);
    pose.leftKnee = lerp(0.42 - pull * 0.3, 0, up);
    pose.rightLeg = lerp(-0.42 + pull * 0.2, -0.05, up);
    pose.rightKnee = lerp(0.12 + pull * 0.34, 0, up);
    pose.bob = lerp(-0.035, 0, up);
    pose.rightArm = lerp(1.15 - pull * 1.35, 0.35, up);
    pose.rightElbow = max(RAKE_LEVEL + pose.lean - pose.rightArm, 0);
    pose.rightArmSpread = -0.12;
    // The other hand holds the handle farther down, until it wipes the brow.
    pose.leftArm = lerp(1.4 - pull * 0.9, 2.3, up);
    pose.leftElbow = lerp(0.2 + pull * 0.55, 1.8, up);
    pose.leftArmSpread = lerp(-0.42, -0.1 + sin(clock * 5) * 0.12, up);
    pose.nod = -0.2 * down;
    pose.twist = -0.12 * down;
  },
  /** The left hand holds the rim and turns the basket; the right one leads the strip in and out. */
  weave(folk, pose, clock) {
    pose.bob = (folk.placement.seat ?? 0.26) / 1.2 + SEAT - HIPS;
    pose.leftLeg = 1.5;
    pose.rightLeg = 1.5;
    pose.leftKnee = 1.3;
    pose.rightKnee = 1.3;
    // Every so often the work is held off, and looked at.
    const look = breather(clock, 14, 2.6);
    const [tuck, pull] = [sin(clock * 3.4), max(sin(clock * 0.85), 0) ** 3];
    pose.lean = lerp(0.24 + tuck * 0.012, 0.04, look);
    pose.nod = lerp(-0.34, -0.12, look);
    pose.headYaw = lerp(sin(clock * 0.85) * 0.1, 0.16, look);
    pose.leftArm = 0.82 + sin(clock * 0.85) * 0.05;
    pose.leftElbow = 0.72;
    pose.leftArmSpread = -0.2;
    // In and out in small steps, and then the whole length is drawn through, up and aside.
    pose.rightArm = lerp(0.86 + tuck * 0.07, 1.3, pull);
    pose.rightElbow = lerp(0.8 - tuck * 0.1, 1.25, pull);
    pose.rightArmSpread = lerp(-0.22 + cos(clock * 3.4) * 0.06, 0.5, pull);
    pose.twist = lerp(0, -0.16, pull);
  },
  stroll(folk, pose, clock) {
    stride(folk, pose);
    const still = 1 - Math.min(folk.pace, 1);
    // Stopped at a corner they look about.
    pose.headYaw = sin(clock * 0.8) * 0.5 * still;
  },
  /** Behind a stall: calls out what there is, holds something up, waves the flies away. */
  sell(folk, pose, clock) {
    const turn = Math.floor(clock / 4.2) % 3;
    const at = (clock % 4.2) / 4.2;
    const share = smoothstep(at, 0, 0.14) * (1 - smoothstep(at, 0.84, 1));
    pose.twist = sin(clock * 0.9) * 0.14;
    pose.headYaw = sin(clock * 0.7) * 0.45;
    if (turn === 0) {
      // A hand beside the mouth, to be heard farther.
      pose.leftArm = lerp(0.2, 2.1, share);
      pose.leftElbow = lerp(0.3, 1.75, share);
      pose.leftArmSpread = lerp(0.14, 0.32, share);
      pose.lean = 0.12 * share;
      pose.bob += max(sin(clock * 9), 0) * 0.012 * share;
    } else if (turn === 1) {
      pose.rightArm = lerp(0.2, 1.7 + sin(clock * 4) * 0.12, share);
      pose.rightElbow = 0.4;
      pose.leftArm = lerp(0.2, 0.95, share);
      pose.leftElbow = 0.9;
    } else {
      pose.lean = 0.3 * share;
      pose.leftArm = lerp(0.2, 1.1 + sin(clock * 5) * 0.2, share);
      pose.rightArm = lerp(0.2, 1.1 - sin(clock * 5) * 0.2, share);
      pose.leftElbow = 0.55;
      pose.rightElbow = 0.55;
    }
    if (folk.placement.hold === 'fan') {
      pose.rightArm = 1.5;
      pose.rightElbow = 1.3;
      pose.rightArmSpread = 0.35 + sin(clock * 7) * 0.32;
    }
  },
  /** Two people and the news of the day: one talks with both hands, then listens and nods. */
  chat(folk, pose, clock) {
    const talking = smoothstep(sin(clock * 0.55 + folk.placement.seed * PI), -0.15, 0.25);
    const [a, b] = [sin(clock * 3.3), sin(clock * 2.5 + 1)];
    pose.leftArm = lerp(0.12, 0.85 + a * 0.35, talking);
    pose.leftElbow = lerp(0.2, 1.05 + b * 0.25, talking);
    pose.rightArm = lerp(0.12, 0.8 + b * 0.4, talking);
    pose.rightElbow = lerp(0.2, 1.1 - a * 0.25, talking);
    pose.nod = (1 - talking) * max(sin(clock * 4.4), 0) * -0.2;
    pose.headYaw = sin(clock * 0.9) * 0.14;
    pose.twist = a * 0.05 * talking;
    pose.leftLeg = 0.05;
    pose.rightLeg = -0.05;
  },
  /** On a low stool, with a bowl of something hot. */
  sit(folk, pose, clock) {
    const seat = (folk.placement.seat ?? 0.3) / 1.2;
    pose.bob = seat + SEAT - HIPS;
    pose.leftLeg = 1.42;
    pose.rightLeg = 1.42;
    pose.leftKnee = 1.5;
    pose.rightKnee = 1.5;
    pose.lean = 0.12;
    if (folk.hold === 'none') {
      // With nothing to eat they look about them, and now and then into the distance.
      const far = breather(clock, 9, 3);
      pose.leftArm = lerp(0.62, 0.7, far);
      pose.leftElbow = 0.62;
      pose.rightArm = lerp(0.62, 1.75, far);
      pose.rightElbow = lerp(0.62, 1.95, far);
      pose.rightArmSpread = lerp(0.14, 0.2, far);
      pose.headYaw = sin(clock * 0.42) * 0.6;
      pose.twist = sin(clock * 0.42) * 0.12;
      return;
    }
    pose.leftArm = 0.85;
    pose.leftElbow = 1.15;
    // Every so often a spoonful.
    const spoon = max(sin(clock * 1.25), 0) ** 2;
    pose.rightArm = 0.8 + spoon * 0.55;
    pose.rightElbow = 1 + spoon * 0.95;
    pose.rightArmSpread = -0.08;
    pose.nod = -0.12 - spoon * 0.12;
    pose.headYaw = sin(clock * 0.45) * 0.4 * (1 - spoon);
  },
  /** Both hands on the broom, one over the other; long strokes from the hips, and one goes along. */
  sweep(folk, pose, clock) {
    stride(folk, pose, 0);
    const swing = strokeOf(clock);
    pose.lean = 0.2;
    pose.twist = swing * SWEEP.twist;
    pose.rightArm = 1.09;
    pose.rightElbow = 0.28;
    pose.rightArmSpread = -0.53;
    pose.leftArm = 1.23;
    pose.leftElbow = 0.27;
    pose.leftArmSpread = -0.9;
    pose.nod = -0.16;
    // The eyes stay on the leaves.
    pose.headYaw = swing * -0.16;
  },
  /** At the oar, standing: falls forward onto it and draws back. */
  row(_folk, pose, clock) {
    rowing(pose, clock * 1.9);
  },
  /** In a deckchair, stretched out, with an arm behind the head: they do nothing at all. */
  lounge(folk, pose, clock) {
    const doze = sin(clock * 0.8);
    pose.bob = (folk.placement.seat ?? 0.36) / 1.2 + SEAT - HIPS;
    pose.tilt = 0.62 + doze * 0.012;
    pose.leftLeg = 0.72;
    pose.rightLeg = 0.78;
    pose.leftKnee = 0.42;
    pose.rightKnee = 0.36 + max(sin(clock * 0.31), 0) * 0.5;
    pose.leftArm = 2.5;
    pose.leftElbow = 2.1;
    pose.leftArmSpread = 0.5;
    pose.rightArm = 0.34;
    pose.rightElbow = 0.95 + doze * 0.03;
    pose.rightArmSpread = -0.16;
    pose.nod = -0.2;
    pose.headYaw = sin(clock * 0.23) * 0.35;
  },
  splash(folk, pose, clock) {
    splashAbout(folk, pose, clock);
  },
  swim(folk, pose, _clock, _time, water) {
    stride(folk, pose);
    swimAlong(folk, pose, water);
  },
  /** At the net on the beach: on the balls of their feet, and up with both hands when it comes. */
  volley(folk, pose, clock, time) {
    const { up, push } = reachFor(folk.placement.seed % VOLLEY_POSTS.length, time);
    const ready = sin(clock * 3.2);
    pose.bob += -0.03 + max(ready, 0) * 0.015 + push * 0.12;
    pose.leftLeg = 0.24 * (1 - push);
    pose.rightLeg = -0.16 * (1 - push);
    pose.leftKnee = pose.rightKnee = 0.3 * (1 - push);
    pose.lean = lerp(0.16, -0.06, up);
    pose.leftArm = pose.rightArm = lerp(0.7, 2.55 + push * 0.35, up);
    pose.leftElbow = pose.rightElbow = lerp(1.1, 0.95 - push * 0.85, up);
    pose.leftArmSpread = pose.rightArmSpread = lerp(0.3, 0.12, up);
    pose.nod = up * 0.45;
  },
  float(folk, pose, clock, _time, water) {
    drift(folk, pose, clock, water);
  },
  play(folk, pose, clock) {
    stride(folk, pose);
    const joy = max(sin(clock * 0.6), 0) * folk.pace;
    pose.leftArmSpread = lerp(0.14, 1.5 + sin(clock * 9) * 0.2, joy);
    pose.rightArmSpread = lerp(0.14, 1.5 - sin(clock * 9) * 0.2, joy);
    pose.lean = 0.12;
  },
  /** Round and round in the great pot, one hand on the hip; now and then a taste. */
  cook(_folk, pose, clock) {
    const taste = breather(clock, 11, 2.2);
    const [a, b] = [sin(clock * 2.6), cos(clock * 2.6)];
    pose.lean = lerp(0.3 + b * 0.06, 0.04, taste);
    pose.twist = a * 0.16 * (1 - taste);
    pose.nod = lerp(-0.25, 0.08, taste);
    pose.rightArm = lerp(1.05 + b * 0.2, 1.35, taste);
    pose.rightElbow = lerp(0.5 - b * 0.2, 1.8, taste);
    pose.rightArmSpread = lerp(a * 0.22, -0.1, taste);
    pose.leftArm = -0.25;
    pose.leftElbow = 1.5;
    pose.leftArmSpread = 0.75;
    pose.leftLeg = 0.12;
    pose.rightLeg = -0.12;
  },
  /** Quick steps with a full tray held out in front. */
  serve(folk, pose) {
    stride(folk, pose, 0);
    pose.twist *= 0.3;
    pose.leftArm = 0.72;
    pose.rightArm = 0.72;
    pose.leftElbow = 0.95;
    pose.rightElbow = 0.95;
    pose.leftArmSpread = 0.04;
    pose.rightArmSpread = 0.04;
    pose.lean = -0.05;
  },
  /** Karaoke: from the bottom of the heart, one hand on the microphone and the other in the air. */
  sing(_folk, pose, _clock, time) {
    // From side to side with every second beat.
    const clock = (time * FEAST_BEAT * PI) / 2.8;
    const high = max(sin(clock * 0.7), 0) ** 2;
    pose.lean = 0.05 - high * 0.26;
    pose.nod = high * 0.3;
    pose.twist = sin(clock * 1.4) * 0.2;
    pose.headYaw = sin(clock * 0.7 + 1) * 0.3;
    pose.rightArm = 1.35 + high * 0.25;
    pose.rightElbow = 1.95;
    pose.rightArmSpread = -0.12;
    pose.leftArm = lerp(0.7 + sin(clock * 1.4) * 0.3, 1.2, high);
    pose.leftElbow = lerp(0.7, 0.15, high);
    pose.leftArmSpread = lerp(0.3, 1.5 + sin(clock * 8) * 0.06, high);
    pose.leftLeg = 0.08 + sin(clock * 2.8) * 0.06;
    pose.rightLeg = -0.08;
    pose.leftKnee = 0.12 + max(sin(clock * 2.8), 0) * 0.3;
    pose.bob += abs(sin(clock * 1.4)) * 0.014;
  },
  /**
   * To the band: the knees give on every beat, the hips and the arms go over from one side to the
   * other every second one, and now and then both hands go up.
   */
  dance(folk, pose, _clock, time) {
    const beat = time * FEAST_BEAT;
    const down = sin(beat * PI) ** 2;
    const sway = sin((beat * PI) / 2);
    const high = smoothstep(sin((beat * PI) / 16 + folk.placement.seed), 0.55, 0.8);
    pose.bob += -down * 0.07;
    pose.leftLeg = 0.2 + sway * 0.16 + down * 0.1;
    pose.rightLeg = 0.2 - sway * 0.16 + down * 0.1;
    pose.leftKnee = 0.34 + down * 0.24 + max(sway, 0) * 0.3;
    pose.rightKnee = 0.34 + down * 0.24 + max(-sway, 0) * 0.3;
    pose.twist = sway * 0.5;
    pose.lean = 0.04;
    pose.headYaw = -sway * 0.36;
    pose.nod = down * 0.12;
    pose.leftArm = lerp(0.95 + sway * 0.4, 0.4, high);
    pose.rightArm = lerp(0.95 - sway * 0.4, 0.4, high);
    pose.leftElbow = lerp(1.35, 0.45, high);
    pose.rightElbow = lerp(1.35, 0.45, high);
    pose.leftArmSpread = lerp(0.42, 2.35 + sway * 0.3, high);
    pose.rightArmSpread = lerp(0.42, 2.35 - sway * 0.3, high);
  },
  /** Incense between the palms: three bows, and a while of standing still. */
  pray(_folk, pose, clock) {
    const at = clock % 12;
    standInPrayer(pose, at < 5.4 ? sin((at / 1.8) * PI) ** 2 : 0);
  },
  sleep({ waking }, pose, clock) {
    lie(pose, clock, 1);
    if (waking) sitUp(pose, clock, waking.up, 0);
  },
  /** On a cushion with folded hands; every so often all the way down. */
  kneel(_folk, pose, clock) {
    const at = clock % 13;
    kneelInPrayer(pose, smoothstep(at, 0, 1.1) * (1 - smoothstep(at, 2, 3.1)));
    pose.bob += CUSHION;
  },
  /** The mallet comes down on the wooden fish, beat after beat. */
  chant(_folk, pose, clock) {
    chantInPrayer(pose, sin(((clock * FOLK_CONFIG.knock) % 1) * PI));
    pose.bob += CUSHION;
  },
};
/** Height of a cushion. */
const CUSHION = 0.06;

/**
 * Standing at a pair of long oars: the weight goes onto the front foot and both arms push the
 * handles out, high, so that the blades are down in the water; then the body draws back with the
 * hands low, and the blades come round above it. `at` runs through a stroke in a full turn, and
 * the blades are in while its cosine is positive. Ông Lái rows like this too.
 */
export function rowing(pose: PlayerPose, at: number): void {
  const push = sin(at);
  const lift = cos(at);
  pose.lean = 0.16 + push * 0.24;
  pose.twist = 0;
  pose.leftLeg = 0.42 + push * 0.12;
  pose.rightLeg = -0.34 + push * 0.12;
  pose.leftKnee = 0.12 + max(push, 0) * 0.42;
  pose.rightKnee = 0.12 + max(-push, 0) * 0.42;
  pose.leftArm = 1.2 + push * 0.5 + lift * 0.3;
  pose.rightArm = pose.leftArm;
  pose.leftElbow = 0.95 - push * 0.7;
  pose.rightElbow = pose.leftElbow;
  pose.leftArmSpread = 0.05;
  pose.rightArmSpread = 0.05;
  pose.headYaw = 0;
  pose.bob = -0.015 - abs(push) * 0.02;
  pose.offsetZ = -push * 0.07;
}

/** On the way to the boat or from it, or waiting for it and looking about. */
export function travelling(gait: Gait, pose: FolkPose, clock: number): void {
  Object.assign(pose, REST);
  pose.leftArmSpread = pose.rightArmSpread = 0.16;
  pose.bob = sin(clock * 1.9) * 0.004;
  stride(gait, pose);
  pose.headYaw = sin(clock * 0.7) * 0.55 * (1 - Math.min(gait.pace, 1));
}

const ON_FOOT = createFolkPose();

/** `share` of the way from whatever a game has them do to walking: out of a bicycle's way. */
export function walkInstead(pose: FolkPose, gait: Gait, clock: number, share: number): void {
  if (share <= 0) return;
  travelling(gait, ON_FOOT, clock);
  for (const part of PARTS) pose[part] = lerp(pose[part], ON_FOOT[part], share);
}

/**
 * On the bench of a boat, `seat` over its boards: knees up, hands in the lap, the body going with
 * the water. `share` of the way from standing to sitting.
 */
export function seatedInBoat(pose: FolkPose, seat: number, clock: number, share: number): void {
  const sway = sin(clock * 1.1);
  const sit = (from: number, to: number): number => lerp(from, to, share);
  pose.bob = sit(pose.bob, seat / 1.2 + SEAT - HIPS);
  pose.leftLeg = sit(pose.leftLeg, 1.62);
  pose.rightLeg = sit(pose.rightLeg, 1.56);
  pose.leftKnee = sit(pose.leftKnee, 1.72);
  pose.rightKnee = sit(pose.rightKnee, 1.66);
  pose.lean = sit(pose.lean, 0.08 + sway * 0.03);
  pose.leftArm = sit(pose.leftArm, 0.72);
  pose.rightArm = sit(pose.rightArm, 0.78);
  pose.leftElbow = sit(pose.leftElbow, 0.95);
  pose.rightElbow = sit(pose.rightElbow, 0.9);
  pose.leftArmSpread = sit(pose.leftArmSpread, -0.12);
  pose.rightArmSpread = sit(pose.rightArmSpread, -0.12);
  pose.twist = sit(pose.twist, sway * 0.03);
  pose.headYaw = sit(pose.headYaw, sin(clock * 0.43) * 0.6);
}
