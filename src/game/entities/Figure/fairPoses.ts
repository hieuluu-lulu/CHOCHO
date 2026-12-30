import { MathUtils } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import type { FairTreat } from '../../../data/fairFolk';
import type { FairAct } from '../../pastimes/fair/fairActs';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { roar } from './laughPoses';
import { clapAlong } from './lionPoses';
import { bend } from './schoolPoses';
import { sellFlowers } from './tetPoses';

/** How people move at the fair who do not play: on the way with a lantern, looking on, at a stall. */

const { sin, PI, max, min } = Math;
const { lerp, smoothstep } = MathUtils;

/** Somebody at the fair, as far as it can be seen of them. */
export interface FairGuise {
  act: FairAct;
  /** For how long they have been doing that, and the clock by which they breathe. */
  since: number;
  clock: number;
  /** Everybody has their own way to laugh. */
  seed: number;
  child: boolean;
  /** They lean on a stick, which is in their right hand. */
  cane: boolean;
  /** Whether they carry a lantern, and how far they are bent down for it, from 0 to 1 and over. */
  lantern: boolean;
  stoops: number;
  /** They have their child by the hand; or this is the child, and has somebody by the hand. */
  leads: boolean;
  led: boolean;
  /** A child stands right before them. */
  guards: boolean;
  /** What they have in their right hand; null for nothing. */
  treat: FairTreat | null;
  /** Which way whoever they talk to is, seen from where they face: to the left for positive. */
  neighbour: number;
}

/** In and out again: 0 at the beginning and at the end of `long`, 1 in between. */
const within = (since: number, long: number, edge = 0.35): number =>
  smoothstep(since, 0, edge) * (1 - smoothstep(since, long - edge, long));

/** Over whatever a walk, or standing about, has made of the pose. */
export function poseAtFair(pose: PlayerPose, guise: Readonly<FairGuise>): void {
  const { act, clock, cane, treat, leads, led, lantern } = guise;
  if (cane) leanOnCane(pose, act === 'walks');
  if (act !== 'walks') ACTS[act](pose, guise);
  if (leads) bend(pose, { rightArm: pose.rightArm * 0.2, rightElbow: 0.08, rightArmSpread: 0.24 });
  if (led) bend(pose, { leftArm: pose.leftArm * 0.2, leftElbow: 0.06, leftArmSpread: 0.78 });
  if (treat !== null && !HANDLES.includes(act)) holdUp(pose, 0, 0.8);
  if (lantern && act !== 'stoops') carryLantern(pose, clock);
}

/** With these the right hand has something else to do than to hold on to what is in it. */
const HANDLES: readonly FairAct[] = ['eats', 'plays', 'gets', 'pays', 'thanks', 'gives'];

/** The left hand before the chest, with the stick from which a lantern hangs. */
function carryLantern(pose: PlayerPose, clock: number): void {
  bend(pose, {
    leftArm: 0.62 + pose.leftArm * 0.08,
    leftElbow: 1.02 + sin(clock * 1.3) * 0.02,
    leftArmSpread: 0.12,
  });
}

/** Chống gậy: bent a little, the right hand on a stick that goes along with every other step. */
function leanOnCane(pose: PlayerPose, walks: boolean): void {
  const swing = walks ? pose.rightLeg * -0.35 : 0;
  bend(pose, {
    rightArm: 0.44 + swing,
    rightElbow: 0.62 - swing * 0.4,
    rightArmSpread: 0.02,
    lean: 0.2,
    nod: 0.16,
  });
}

/** What has been bought: before the chest, or at the mouth for `bite` 1. */
function holdUp(pose: PlayerPose, bite: number, share = 1): void {
  bend(
    pose,
    {
      rightArm: lerp(0.5, 1.06, bite),
      rightElbow: lerp(1.25, 1.34, bite),
      rightArmSpread: lerp(-0.12, -0.66, bite),
    },
    share,
  );
}

type Actor = (pose: PlayerPose, guise: Readonly<FairGuise>) => void;

const ACTS: Readonly<Record<Exclude<FairAct, 'walks'>, Actor>> = {
  /** Down on bent knees to where a lantern stands, before the left foot. */
  stoops(pose, { stoops, cane }) {
    const down = sin(min(stoops, 1) * PI);
    bend(
      pose,
      {
        lean: cane ? 0.95 : 0.86,
        nod: 0.24,
        leftLeg: 0.72,
        rightLeg: 0.42,
        leftKnee: 0.98,
        rightKnee: 1.05,
        leftArm: 1.42,
        leftElbow: 0.12,
        leftArmSpread: 0.16,
        bob: -0.09,
      },
      down,
    );
    if (!cane) bend(pose, { rightArm: 0.9, rightElbow: 0.55, rightArmSpread: 0.05 }, down);
  },
  /** Weight on one leg, then on the other; a hand on the shoulder of the child before them. */
  watches(pose, { clock, seed, child, guards, cane }) {
    const shift = sin(clock * 0.45 + seed);
    bend(pose, {
      leftLeg: max(shift, 0) * 0.12,
      leftKnee: max(shift, 0) * 0.24,
      rightLeg: max(-shift, 0) * 0.12,
      rightKnee: max(-shift, 0) * 0.24,
      headYaw: sin(clock * 0.37 + seed) * 0.42,
    });
    if (guards)
      bend(pose, { rightArm: 0.98, rightElbow: 0.22, rightArmSpread: -0.3, nod: 0.02, lean: 0.07 });
    else if (child) pose.bob += max(sin(clock * 5 + seed), 0) * 0.018;
    else if (seed % 3 === 0 && !cane)
      // Arms folded, as one stands there who has seen it all.
      bend(pose, {
        ...{ leftArm: 0.86, rightArm: 0.8, leftElbow: 1.5, rightElbow: 1.56 },
        ...{ leftArmSpread: -0.62, rightArmSpread: -0.6, lean: -0.05 },
      });
    else if (seed % 3 === 1)
      // Hands behind the back.
      bend(pose, {
        ...{ leftArm: -0.42, leftElbow: 0.5, leftArmSpread: -0.28, lean: -0.04 },
        ...(cane ? {} : { rightArm: -0.42, rightElbow: 0.5, rightArmSpread: -0.28 }),
      });
  },
  laughs(pose, { since, clock, seed, child, cane, treat }) {
    const free = cane || treat !== null ? 'left' : 'both';
    const mirth = smoothstep(since, 0, 0.4) * 0.9;
    roar(pose, { mirth, clock, seed, child, seated: false, free });
  },
  claps(pose, { clock, seed, since, cane }) {
    if (cane) {
      // One hand has the stick: the other one pats it.
      bend(pose, { leftArm: 0.72, leftElbow: 0.95 + sin(clock * 11) * 0.2, leftArmSpread: -0.42 });
      return;
    }
    clapAlong(pose, clock * (2.9 + (seed % 5) * 0.13), smoothstep(since, 0, 0.3));
  },
  /** Kìa! At anh Hiệu, and to whoever stands beside them. */
  points(pose, { since, clock, child, cane, neighbour }) {
    const out = within(since, 2.6);
    const [arm, elbow, spread] = cane
      ? (['leftArm', 'leftElbow', 'leftArmSpread'] as const)
      : (['rightArm', 'rightElbow', 'rightArmSpread'] as const);
    bend(pose, { [arm]: 1.46, [elbow]: 0.06, [spread]: -0.12, lean: 0.08 }, out);
    pose.headYaw = lerp(pose.headYaw, neighbour * smoothstep(sin(clock * 1.7), 0.2, 0.6), 0.9);
    if (child) pose.bob += max(sin(clock * 9), 0) * 0.05 * out;
  },
  /** With whoever stands beside them, a hand going along with what is said. */
  chats(pose, { clock, seed, cane, treat, neighbour }) {
    const speaks = smoothstep(sin(clock * 0.8 + seed), -0.3, 0.3);
    const beat = sin(clock * 5.2 + seed);
    pose.headYaw = neighbour * 0.95;
    pose.twist = -neighbour * 0.22;
    pose.nod = lerp(sin(clock * 3.1) * 0.08, 0.04, speaks);
    const said = { arm: 0.72 + beat * 0.16, elbow: 1.12 + beat * 0.28, spread: 0.14 };
    if (!cane && treat === null)
      bend(
        pose,
        { rightArm: said.arm, rightElbow: said.elbow, rightArmSpread: said.spread },
        speaks,
      );
    else
      bend(pose, { leftArm: said.arm, leftElbow: said.elbow, leftArmSpread: said.spread }, speaks);
  },
  /** Up to the mouth, a bite, and down again to chew. */
  eats(pose, { clock, seed }) {
    const at = (clock + seed) % 4.2;
    const bite = within(at, 1.7, 0.45);
    holdUp(pose, bite);
    pose.nod = lerp(sin(clock * 9) * 0.03, -0.06, bite);
    pose.headYaw *= 1 - bite;
  },
  /** Chong chóng: held out before the face, and blown at until it whirls. */
  plays(pose, { clock, seed }) {
    const at = (clock + seed) % 5;
    const blows = within(at, 1.9, 0.4);
    bend(pose, {
      ...{ rightArm: 1.12 + blows * 0.1, rightElbow: 0.72 + blows * 0.3 },
      rightArmSpread: lerp(0.02, -0.42, blows),
      ...{ nod: lerp(0.06, -0.1, blows), lean: 0.04 + blows * 0.08 },
    });
    pose.headYaw *= 1 - blows;
    pose.bob += max(sin(clock * 7), 0) * 0.03 * (1 - blows);
  },
  /** Which one? That one, there. */
  asks(pose, { since, clock }) {
    bend(pose, {
      rightArm: 1.02 + sin(clock * 6) * 0.05,
      rightElbow: 0.3,
      rightArmSpread: -0.1 + sin(since * 2.4) * 0.14,
      lean: 0.16,
      nod: -0.1 + sin(clock * 5) * 0.06,
      headYaw: 0,
    });
  },
  gets(pose, { since }) {
    const out = smoothstep(since, 0, 0.45);
    bend(pose, { rightArm: 1.38, rightElbow: 0.28, rightArmSpread: -0.1, lean: 0.14 }, out);
    pose.headYaw = 0;
  },
  /** The note goes over with the left hand; the right one has what it is for. */
  pays(pose, { since }) {
    holdUp(pose, 0);
    const out = within(since, 1.3, 0.4);
    bend(pose, { leftArm: 0.4, leftElbow: 1.3, leftArmSpread: -0.1 });
    bend(pose, { leftArm: 1.42, leftElbow: 0.2, leftArmSpread: -0.12, lean: 0.15 }, out);
    pose.headYaw = 0;
  },
  thanks(pose, { since, treat }) {
    if (treat !== null) holdUp(pose, 0);
    const bow = within(since, 0.8, 0.3);
    bend(pose, { lean: 0.3, nod: -0.16, headYaw: 0 }, bow);
  },
  /** Down to the child that waits for it. */
  gives(pose, { since }) {
    const out = smoothstep(since, 0.1, 0.8);
    holdUp(pose, 0);
    bend(pose, { rightArm: 0.98, rightElbow: 0.24, rightArmSpread: -0.24, lean: 0.3 }, out);
    pose.nod = -0.16 * out;
    pose.headYaw = -0.1;
  },
  /** Both hands up for it, on tiptoe. */
  begs(pose, { since, clock }) {
    const up = smoothstep(since, 0, 0.4);
    bend(
      pose,
      {
        ...{ leftArm: 1.75, rightArm: 1.75, leftElbow: 0.35, rightElbow: 0.35 },
        ...{ leftArmSpread: -0.18, rightArmSpread: -0.18, nod: 0.3, headYaw: 0 },
      },
      up,
    );
    pose.bob += max(sin(clock * 8), 0) * 0.03 * up;
  },
  calls(pose, { clock }) {
    sellFlowers(pose, clock);
  },
  /** Mại dô! An open hand goes over what lies there. */
  shows(pose, { clock }) {
    const along = sin(clock * 1.8);
    bend(pose, {
      ...{ rightArm: 0.98, rightElbow: 0.42, rightArmSpread: 0.05 + along * 0.4 },
      ...{ leftArm: 0.5, leftElbow: 1.05, leftArmSpread: 0.1 },
      ...{ lean: 0.16, nod: 0.1, twist: along * 0.12, headYaw: along * -0.2 },
    });
  },
  /** Bent over the table: one is picked out, and taken up. */
  picks(pose, { since }) {
    const down = within(since, 1.2, 0.35);
    bend(pose, { rightArm: 0.9, rightElbow: 0.9, rightArmSpread: 0, leftArm: 0.4, leftElbow: 0.8 });
    bend(pose, { rightArm: 0.86, rightElbow: 0.3, lean: 0.44, nod: -0.16 }, down);
    pose.headYaw = 0;
  },
  hands(pose, { since }) {
    const out = within(since, 1, 0.3);
    bend(pose, { rightArm: 0.6, rightElbow: 1.2, rightArmSpread: -0.08 });
    bend(pose, { rightArm: 1.4, rightElbow: 0.18, rightArmSpread: -0.1, lean: 0.2 }, out);
    pose.headYaw = 0;
  },
  /** Takes the note, looks at it, and puts it away. */
  cashes(pose, { since }) {
    const out = within(since, 0.95, 0.35);
    const away = smoothstep(since, 0.85, 1.2);
    bend(pose, { leftArm: 0.7, leftElbow: 1.4, leftArmSpread: -0.2, nod: -0.12, headYaw: 0 });
    bend(pose, { leftArm: 1.42, leftElbow: 0.16, leftArmSpread: -0.12, lean: 0.18 }, out);
    bend(pose, { leftArm: -0.1, leftElbow: 0.7, leftArmSpread: 0.14 }, away);
  },
};

/** What is to be read in their face. */
export function feelingAtFair({ act, clock, seed }: Readonly<FairGuise>): ExpressionId {
  switch (act) {
    case 'laughs':
      return 'laughing';
    case 'claps':
    case 'begs':
      return 'beaming';
    case 'points':
      return 'surprised';
    case 'chats':
      return sin(clock * 0.8 + seed) > 0 ? 'chatting' : 'happy';
    case 'eats':
      return 'eating';
    case 'asks':
    case 'calls':
    case 'shows':
      return 'chatting';
    case 'picks':
      return 'busy';
    case 'gives':
      return 'tender';
    case 'watches':
      return sin(clock * 0.31 + seed) > 0.3 ? 'eager' : 'happy';
    case 'plays':
      return (clock + seed) % 5 < 1.9 ? 'surprised' : 'beaming';
    case 'stoops':
    case 'walks':
    case 'gets':
    case 'pays':
    case 'thanks':
    case 'hands':
    case 'cashes':
      return 'happy';
  }
}
