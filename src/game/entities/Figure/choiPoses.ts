import { MathUtils } from 'three';
import { CALL, JOY, LAUGHS, STRIKE, TRIUMPH } from '../../pastimes/fair/choiBeat';
import type { HutActing } from '../../pastimes/fair/choiActing';
import type { PlayerPose } from '../Player/PlayerAnimator';
import type { FoldedPose } from './figureBones';
import { roar } from './laughPoses';

/** What people do at bài chòi: those in the huts, whoever sings, the runner and the band. */

const { lerp, smoothstep } = MathUtils;
const { sin, cos, abs, PI, min, max } = Math;

/** 0 before `from` and after `to`, and 1 in between; it takes so long to come and to go. */
const during = (at: number, from: number, to: number, rise = 0.12, fall = 0.3): number =>
  smoothstep(at, from, from + rise) * (1 - smoothstep(at, to - fall, to));

const JOINTS = [
  ...(['leftArm', 'rightArm', 'leftElbow', 'rightElbow'] as const),
  ...(['leftArmSpread', 'rightArmSpread', 'lean', 'twist', 'nod', 'bob'] as const),
] as const satisfies readonly (keyof PlayerPose)[];
type Upper = Readonly<Partial<Record<(typeof JOINTS)[number], number>>>;

/** Brings the upper half of somebody so far into another pose. */
function into(pose: PlayerPose, goal: Upper, share: number): void {
  if (share <= 0) return;
  for (const joint of JOINTS) {
    const to = goal[joint];
    if (to !== undefined) pose[joint] = lerp(pose[joint], to, share);
  }
}

/** The same objects over and over: nothing is made anew for a pose. */
const goal: Record<(typeof JOINTS)[number], number> = {
  ...{ leftArm: 0, rightArm: 0, leftElbow: 0, rightElbow: 0 },
  ...{ leftArmSpread: 0, rightArmSpread: 0, lean: 0, twist: 0, nod: 0, bob: 0 },
};
const laugh = {
  ...{ mirth: 0, clock: 0, seed: 0, child: false, seated: true },
  free: 'left' as const,
};

/**
 * On a mat, a hand on either knee: a child with its feet before it, and whoever is `folded` with
 * crossed legs.
 */
export function sitDown(pose: FoldedPose, share: number, breath: number, folded = true): void {
  pose.leftLeg = lerp(pose.leftLeg, 1.36, share);
  pose.rightLeg = lerp(pose.rightLeg, 1.3, share);
  pose.leftKnee = lerp(pose.leftKnee, folded ? 2.125 : 2.3, share);
  pose.rightKnee = lerp(pose.rightKnee, folded ? 1.734 : 2.22, share);
  if (folded) pose.folded = share;
  pose.offsetZ = lerp(pose.offsetZ, 0.04, share);
  pose.squash = lerp(pose.squash, 0, share);
  into(pose, SITTING, share);
  pose.bob += breath * 0.005 * share;
}
const SITTING: Upper = {
  ...{ leftArm: 0.66, rightArm: 0.6, leftElbow: 0.42, rightElbow: 0.62 },
  ...{ leftArmSpread: 0.14, rightArmSpread: 0.16, lean: 0.05, twist: 0, nod: 0, bob: -0.3 },
};

/** Both legs under one again. */
export function unfold(pose: FoldedPose): void {
  pose.folded = 0;
}

/** Up a ladder, or down it: hand over hand, and one knee after the other. */
function climb(pose: PlayerPose, rung: number, share: number): void {
  const step = rung * 4 * PI;
  const [one, other] = [0.5 + 0.5 * sin(step), 0.5 - 0.5 * sin(step)];
  pose.leftLeg = lerp(pose.leftLeg, 0.35 + 0.95 * one, share);
  pose.rightLeg = lerp(pose.rightLeg, 0.35 + 0.95 * other, share);
  pose.leftKnee = lerp(pose.leftKnee, 0.4 + 1.1 * one, share);
  pose.rightKnee = lerp(pose.rightKnee, 0.4 + 1.1 * other, share);
  goal.leftArm = 1.5 + 0.75 * other;
  goal.rightArm = 1.5 + 0.75 * one;
  goal.leftElbow = 0.75 - 0.4 * other;
  goal.rightElbow = 0.75 - 0.4 * one;
  goal.leftArmSpread = goal.rightArmSpread = 0.02;
  goal.lean = 0.12;
  goal.twist = 0.1 * sin(step);
  goal.nod = 0.22;
  goal.bob = 0;
  into(pose, goal, share);
}

/** Whoever is in a hut, or on the way up into it; over whatever they were doing. */
export function poseInHut(
  pose: FoldedPose,
  acting: Readonly<HutActing>,
  clock: number,
  folded = true,
): void {
  const { rung, sits, struck, wrong, won, laughs, dealt, listens, look, seed } = acting;
  if (rung !== null) climb(pose, rung, min(rung * 8, 1) * (1 - sits));
  if (sits <= 0) return;
  sitDown(pose, sits, sin(clock * 1.9), folded);
  pose.headYaw = lerp(pose.headYaw, look, sits);
  if (sits < 1) return;
  if (dealt < Infinity) putIntoRack(pose, dealt);
  if (listens) listen(pose, seed, clock);
  if (struck < 8) strike(pose, struck, won < 8);
  if (won < TRIUMPH) triumph(pose, won, clock);
  else if (wrong < 4) blush(pose, wrong, clock);
  else if (struck < JOY + 1) rejoice(pose, struck, clock);
  if (laughs < LAUGHS) {
    laugh.mirth = during(laughs, 0.25 + (seed % 3) * 0.12, LAUGHS, 0.2, 0.5);
    [laugh.clock, laugh.seed] = [clock, seed];
    if (laugh.mirth > 0.01) roar(pose, laugh);
    // Heads back in between, for those who do not hide it.
    if (seed % 2 !== 0) pose.nod += 0.24 * laugh.mirth * (0.5 + 0.5 * sin(clock * 2.6 + seed));
  }
}

/** The three cards, one after the other: from the lap up into the cut of the rack. */
function putIntoRack(pose: PlayerPose, since: number): void {
  for (let card = 0; card < 3; card += 1) {
    const at = since - dealtAt(card);
    const reach = during(at, -0.35, 0.65, 0.3, 0.35);
    if (reach <= 0) continue;
    pose.headYaw = lerp(pose.headYaw, 0.62 - card * 0.18, reach);
    into(pose, REACHES[card] ?? PORES, reach);
  }
  // And a good look at them.
  const looks = during(since, 3.2, 5.6, 0.3, 0.5);
  pose.headYaw = lerp(pose.headYaw, 0.32, looks);
  into(pose, PORES, looks);
}
/** The left hand is at the head of the card then, from the one on the outside to the last one. */
const REACHES: readonly Upper[] = [
  { leftArm: 2.47, leftElbow: 0.2, leftArmSpread: 0.98, lean: 0.68, twist: -0.42, nod: 0.05 },
  { leftArm: 2.29, leftElbow: 0.06, leftArmSpread: 0.63, lean: 0.62, twist: -0.28, nod: 0.02 },
  { leftArm: 2.04, leftElbow: 0.1, leftArmSpread: 0.05, lean: 0.58, twist: -0.14, nod: 0 },
];
const PORES: Upper = { lean: 0.3, nod: -0.34, leftArm: 0.98, leftElbow: 0.5, leftArmSpread: 0.04 };
/** When a card stands in the rack, in seconds since they are dealt. */
export const dealtAt = (card: number): number => 0.75 + card * 0.8;

/** All ears: some with a hand behind the ear; and now and then a look at one's cards. */
function listen(pose: PlayerPose, seed: number, clock: number): void {
  const peeks = during((clock * 0.31 + seed * 0.37) % 1, 0.62, 0.9, 0.08, 0.1);
  into(pose, LEANS, 1);
  if (seed % 3 === 0) into(pose, EAR, 1 - peeks);
  pose.headYaw = lerp(pose.headYaw, 0.32, peeks);
  into(pose, PEEKS, peeks);
}
const LEANS: Upper = { lean: 0.17, nod: 0.05 };
const EAR: Upper = { leftArm: 1.5, leftElbow: 2.25, leftArmSpread: 0.62 };
const PEEKS: Upper = { lean: 0.24, nod: -0.3 };

/** Cốc, cốc, cốc: the stick comes down on the mõ, which hangs before the right shoulder. */
function strike(pose: PlayerPose, since: number, wins: boolean): void {
  const { times, apart, rattle } = STRIKE;
  const [every, lasts] = wins ? [rattle, STRIKE.wins * rattle] : [apart, times * apart];
  const share = during(since, -0.1, lasts + 0.35, 0.1, 0.3);
  if (share <= 0) return;
  const up = since < lasts ? abs(sin((since / every) * PI)) : 0.6;
  goal.rightArm = 1.56 + 0.12 * up;
  goal.rightElbow = 0.34 + 0.66 * up;
  goal.rightArmSpread = 0.21;
  goal.leftArm = 0.82;
  goal.leftElbow = 0.4;
  goal.leftArmSpread = 0.2;
  goal.lean = 0.25;
  goal.twist = -0.05;
  goal.nod = 0.02;
  goal.bob = -0.3 + 0.012 * up;
  into(pose, goal, share);
  pose.headYaw = lerp(pose.headYaw, -0.3, share);
}

/** One flag more: a fist is shaken, and a small hop on one's behind. */
function rejoice(pose: PlayerPose, since: number, clock: number): void {
  const share = during(since, 0.62, JOY + 0.6, 0.16, 0.4);
  if (share <= 0) return;
  const hop = abs(sin(clock * 8.5));
  goal.leftArm = 0.5;
  goal.rightArm = 0.3;
  goal.leftElbow = 1.5 + 0.3 * hop;
  goal.rightElbow = 0.5 + 0.4 * hop;
  goal.leftArmSpread = 1.1;
  goal.rightArmSpread = 2.35 + 0.2 * hop;
  goal.lean = -0.04;
  goal.twist = 0.08 * sin(clock * 8.5);
  goal.nod = 0.16;
  goal.bob = -0.3 + 0.035 * hop;
  into(pose, goal, share);
}

/** Tới! Both arms go up, and wave from side to side. */
function triumph(pose: PlayerPose, since: number, clock: number): void {
  const share = during(since, STRIKE.wins * STRIKE.rattle, TRIUMPH, 0.25, 0.6);
  if (share <= 0) return;
  const [hop, sway] = [abs(sin(clock * 7)), sin(clock * 7)];
  goal.leftArm = goal.rightArm = 0.2;
  goal.leftElbow = goal.rightElbow = 0.22;
  goal.leftArmSpread = 2.55 + 0.25 * sway;
  goal.rightArmSpread = 2.55 - 0.25 * sway;
  goal.lean = -0.08;
  goal.twist = 0.12 * sway;
  goal.nod = 0.24;
  goal.bob = -0.3 + 0.05 * hop;
  into(pose, goal, share);
  pose.headYaw = lerp(pose.headYaw, 0.2 * sway, share);
}

/** Not theirs at all: they look at their cards once more, and hide behind a hand. */
function blush(pose: PlayerPose, since: number, clock: number): void {
  const checks = during(since, 0.5, 1.3, 0.2, 0.3);
  pose.headYaw = lerp(pose.headYaw, 0.34, checks);
  into(pose, PORES, checks);
  const hides = during(since, 1.05, 3.9, 0.3, 0.6);
  if (hides <= 0) return;
  goal.leftArm = 1.22;
  goal.leftElbow = 2.05;
  goal.leftArmSpread = -0.34;
  // The other one scratches the back of the head.
  goal.rightArm = 1.72;
  goal.rightElbow = 2.15 + 0.12 * sin(clock * 17);
  goal.rightArmSpread = 0.78;
  goal.lean = 0.22;
  goal.twist = 0;
  goal.nod = -0.26;
  goal.bob = -0.315;
  into(pose, goal, hides);
  pose.headYaw = lerp(pose.headYaw, 0.12 * sin(clock * 3), hides);
}

/** What anh Hiệu is at. */
export interface Calling {
  readonly scene: 'rest' | 'gather' | 'ready' | 'call';
  readonly since: number;
  readonly named: boolean;
  /** Since somebody has struck rightly, or everybody laughs; Infinity if not. */
  readonly struck: number;
  readonly laughs: number;
}

/** From when to when he has the card in his hand. */
export const SHOWN = { from: 0.42, to: 9.4 } as const;

/**
 * Anh Hiệu, with the tube in his left arm: he shakes it, draws a card, holds it up and sings, with
 * the whole body in it, and at the name holds it out to both rows.
 */
export function callCards(pose: PlayerPose, calling: Calling, clock: number): void {
  const { scene, since, named, struck, laughs } = calling;
  into(pose, HOLDS_TUBE, 1);
  if (scene === 'ready') {
    // All the cards are back in it, and are shaken well.
    shakeTube(pose, during(since, 0.2, 5.4, 0.3, 0.5), clock);
    return;
  }
  if (scene !== 'call') {
    const sways = sin(clock * 1.1);
    pose.twist = 0.12 * sways;
    pose.headYaw = 0.4 * sin(clock * 0.6);
    if (scene === 'gather') into(pose, BECKONS, 0.5 + 0.5 * sin(clock * 5.5));
    return;
  }
  shakeTube(pose, during(since, -0.4, 0.4, 0.05, 0.15), clock);
  const draws = during(since, 0.2, CALL.drawn + 0.15, 0.2, 0.3);
  into(pose, DRAWS, draws);
  const holds = during(since, CALL.drawn - 0.15, SHOWN.to, 0.35, 0.7);
  if (holds <= 0) return;
  const beat = ((since - CALL.drawn) / CALL.pulse) * PI * 0.5;
  const sway = sin(beat);
  // With the lines of the verse the arm goes out wide and comes back.
  const wide = 0.5 - 0.5 * cos(beat * 0.5);
  goal.rightArm = 1.72 + 0.22 * wide;
  goal.rightElbow = 0.72 - 0.3 * wide;
  goal.rightArmSpread = 0.34 + 0.4 * wide;
  goal.leftArm = HOLDS_TUBE.leftArm;
  goal.leftElbow = HOLDS_TUBE.leftElbow;
  goal.leftArmSpread = HOLDS_TUBE.leftArmSpread;
  goal.lean = 0.02 - 0.08 * wide;
  goal.twist = 0.16 * sway;
  goal.nod = 0.1 + 0.05 * sway;
  goal.bob = 0.018 * abs(sway);
  into(pose, goal, holds);
  pose.leftKnee = max(sway, 0) * 0.3 * holds;
  pose.leftLeg = max(sway, 0) * 0.16 * holds;
  pose.rightKnee = max(-sway, 0) * 0.3 * holds;
  pose.rightLeg = max(-sway, 0) * 0.16 * holds;
  pose.headYaw = 0.22 * sin(beat * 0.5) * holds;
  // The name: up on his toes, and out with the card.
  if (named) into(pose, SHOWS, smoothstep(since, 4.55, 4.85) * holds);
  if (struck < 2.2) into(pose, POINTS, during(struck, 0.15, 2.2, 0.2, 0.5));
  if (laughs < LAUGHS) {
    laugh.mirth = during(laughs, 0.3, LAUGHS, 0.2, 0.5);
    [laugh.clock, laugh.seed] = [clock, 3];
    pose.lean = lerp(pose.lean, -0.2 + 0.03 * sin(clock * 24), laugh.mirth);
    pose.nod = lerp(pose.nod, 0.34, laugh.mirth);
    pose.bob += abs(sin(clock * 12)) * 0.012 * laugh.mirth;
  }
}
const HOLDS_TUBE = {
  ...{ leftArm: 0.5, leftElbow: 1.42, leftArmSpread: -0.12 },
  ...{ rightArm: 0.16, rightElbow: 0.3, rightArmSpread: 0.16 },
} as const satisfies Upper;
const BECKONS: Upper = { rightArm: 1.7, rightElbow: 1.1, rightArmSpread: 0.36, lean: 0.08 };
const DRAWS: Upper = { rightArm: 0.86, rightElbow: 1.62, rightArmSpread: -0.42, nod: -0.3 };
const SHOWS: Upper = {
  ...{ rightArm: 1.66, rightElbow: 0.06, rightArmSpread: 0.1 },
  ...{ lean: 0.1, bob: 0.03, nod: 0.12 },
};
const POINTS: Upper = { rightArm: 1.9, rightElbow: 0.12, rightArmSpread: 0.06, lean: -0.06 };

/** The tube goes up and down before the belly, with both hands on it. */
function shakeTube(pose: PlayerPose, share: number, clock: number): void {
  if (share <= 0) return;
  const shake = sin(clock * 21);
  goal.leftArm = 0.74 + 0.16 * shake;
  goal.leftElbow = 1.5 + 0.1 * shake;
  goal.leftArmSpread = -0.16;
  goal.rightArm = 0.82 + 0.16 * shake;
  goal.rightElbow = 1.36 + 0.1 * shake;
  goal.rightArmSpread = -0.4;
  goal.lean = 0.04;
  goal.twist = 0.06 * shake;
  goal.nod = -0.1;
  goal.bob = 0.01 * shake;
  into(pose, goal, share);
}

/** With the long pole of the flags: upright before one on the way, and up to the post there. */
export function carryPole(pose: PlayerPose, clock: number, puts: number): void {
  pose.rightArm = 0.62 + 0.05 * sin(clock * 11);
  pose.rightElbow = 0.95;
  pose.rightArmSpread = 0.12;
  if (puts <= 0) return;
  const up = smoothstep(puts, 0, 0.4) * (1 - smoothstep(puts, 0.62, 1));
  goal.rightArm = 1.5;
  goal.rightElbow = 0.12;
  goal.rightArmSpread = 0;
  goal.leftArm = 1.32;
  goal.leftElbow = 0.34;
  goal.leftArmSpread = -0.3;
  goal.lean = -0.06;
  goal.twist = 0;
  goal.nod = 0.42;
  goal.bob = 0.07;
  into(pose, goal, up);
}

/** Đàn cò: the box on the thigh, the left hand up at its neck, and the bow goes to and fro. */
export function bowFiddle(pose: FoldedPose, clock: number, plays: number): void {
  sitDown(pose, 1, sin(clock * 1.7));
  const bow = sin(clock * lerp(1.2, 6.6, plays)) * lerp(0.06, 1, plays);
  pose.leftArm = 0.98;
  pose.leftElbow = 1.42 + 0.05 * sin(clock * 9) * plays;
  pose.leftArmSpread = -0.1;
  pose.rightArm = 0.6 + 0.04 * bow;
  pose.rightElbow = 1.02 - 0.12 * bow;
  pose.rightArmSpread = 0.06 + 0.3 * bow;
  pose.lean = 0.08 + 0.04 * sin(clock * 1.65) * plays;
  pose.twist = 0.07 * bow;
  pose.headYaw = 0.18 + 0.1 * sin(clock * 0.8);
  pose.nod = -0.1 + 0.05 * sin(clock * 3.3) * plays;
}

/** At the small drum; `beat` counts its strokes, one hand after the other. */
export function beatLow(pose: FoldedPose, beat: number, clock: number, plays: number): void {
  sitDown(pose, 1, sin(clock * 1.8));
  const [left, right] = [max(sin(beat * PI), 0), max(-sin(beat * PI), 0)];
  pose.leftArm = lerp(0.72, 0.92 + 0.42 * left, plays);
  pose.rightArm = lerp(0.72, 0.92 + 0.42 * right, plays);
  pose.leftElbow = lerp(0.62, 0.52 + 0.5 * left, plays);
  pose.rightElbow = lerp(0.62, 0.52 + 0.5 * right, plays);
  pose.leftArmSpread = pose.rightArmSpread = -0.04;
  pose.lean = 0.14;
  pose.twist = 0.08 * (right - left) * plays;
  pose.nod = -0.06 + 0.07 * abs(sin(beat * PI)) * plays;
  pose.headYaw = 0.2 * sin(clock * 0.7);
}

/** Sanh: two slats of hard wood that clap together before the chest. */
export function clapSlats(pose: FoldedPose, beat: number, clock: number, plays: number): void {
  sitDown(pose, 1, sin(clock * 2));
  const open = abs(sin(beat * PI)) * plays;
  pose.leftArm = lerp(0.8, 1.12, plays);
  pose.rightArm = pose.leftArm;
  pose.leftElbow = pose.rightElbow = lerp(0.8, 1, plays);
  pose.leftArmSpread = pose.rightArmSpread = lerp(-0.3, 0.12, open);
  pose.lean = 0.05;
  pose.twist = 0.06 * sin(beat * PI * 0.5) * plays;
  pose.nod = 0.06 * open;
  pose.headYaw = -0.24 + 0.14 * sin(clock * 0.9);
}
