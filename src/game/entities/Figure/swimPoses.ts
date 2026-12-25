import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { HIP_HEIGHT } from '../Player/playerRig';

/** How somebody lies in the water, in the measures of a figure that is not scaled. */
export interface Swimming {
  /** How far above the feet the surface is. */
  readonly surface: number;
  /** Runs through a stroke with every whole number. */
  readonly stroke: number;
  /** 0 treading water upright, 1 stretched out on the way somewhere. */
  readonly prone: number;
  /** 0 breaststroke, 1 crawl. */
  readonly hurry: number;
  /** How far they have gone under after a jump, 0 to 1. */
  readonly under: number;
  /** 1 hanging in a swim ring, instead of all that; 0 without one. */
  readonly ring: number;
}

const { sin, cos, max, PI } = Math;
const { lerp, smoothstep } = MathUtils;

/** How far the hips lie below the surface: of somebody upright, and of somebody stretched out. */
const HIPS = { upright: 0.3, prone: 0.12 } as const;
/** How far the body is tipped forward for it, in radians. */
const TIPPED = { upright: 0.1, prone: 1.36 } as const;
/** How far down a jump from the jetty takes one. */
const DUNKED = 0.85;

/** Arms and legs at one moment of a stroke. */
type Limbs = Pick<
  PlayerPose,
  | 'leftArm'
  | 'rightArm'
  | 'leftElbow'
  | 'rightElbow'
  | 'leftArmSpread'
  | 'rightArmSpread'
  | 'leftLeg'
  | 'rightLeg'
  | 'leftKnee'
  | 'rightKnee'
  | 'twist'
>;
const createLimbs = (): Limbs => ({
  leftArm: 0,
  rightArm: 0,
  leftElbow: 0,
  rightElbow: 0,
  leftArmSpread: 0,
  rightArmSpread: 0,
  leftLeg: 0,
  rightLeg: 0,
  leftKnee: 0,
  rightKnee: 0,
  twist: 0,
});
/** The hips hang this far under water in a swim ring; a jump takes one down only so much of the way. */
const RINGED = { hips: 0.1, dunked: 0.35 } as const;
const [breast, crawl, tread] = [createLimbs(), createLimbs(), createLimbs()];
const hang = createLimbs();
const LIMBS = Object.keys(breast) as (keyof Limbs)[];

/** Like a frog: a long glide, the arms sweep out and back to the chin, and the legs kick. */
function breaststroke(limbs: Limbs, stroke: number): void {
  const at = stroke - Math.floor(stroke);
  const out = smoothstep(at, 0.3, 0.55);
  const drawn = smoothstep(at, 0.5, 0.72);
  const shot = smoothstep(at, 0.76, 0.98);
  const arm = lerp(lerp(lerp(2.95, 2.1, out), 1.25, drawn), 2.95, shot);
  const elbow = lerp(lerp(lerp(0.06, 0.35, out), 2, drawn), 0.06, shot);
  const spread = lerp(lerp(lerp(0.04, 1.15, out), 0.1, drawn), 0.04, shot);
  limbs.leftArm = limbs.rightArm = arm;
  limbs.leftElbow = limbs.rightElbow = elbow;
  limbs.leftArmSpread = limbs.rightArmSpread = spread;
  const tucked = smoothstep(at, 0.5, 0.74) * (1 - smoothstep(at, 0.76, 0.9));
  limbs.leftLeg = limbs.rightLeg = lerp(-0.06, 0.95, tucked);
  limbs.leftKnee = limbs.rightKnee = lerp(0.08, 1.8, tucked);
  limbs.twist = 0;
}

/**
 * One arm after the other: down through the water to the hip, and back to the front through the
 * air. The shoulders roll with it, so that the arm that swings forward comes out of the water.
 */
function crawling(limbs: Limbs, stroke: number): void {
  const at = stroke * PI * 2;
  for (const side of [0, 1]) {
    const turn = at + side * PI;
    const arm = 1.55 + 1.42 * cos(turn);
    const over = max(-sin(turn), 0);
    if (side === 0) {
      limbs.leftArm = arm;
      limbs.leftElbow = 0.12 + over * 0.3;
      limbs.leftArmSpread = 0.08 + over * 1.6;
    } else {
      limbs.rightArm = arm;
      limbs.rightElbow = 0.12 + over * 0.3;
      limbs.rightArmSpread = 0.08 + over * 1.6;
    }
  }
  const kick = sin(at * 3);
  limbs.leftLeg = kick * 0.3;
  limbs.rightLeg = -kick * 0.3;
  limbs.leftKnee = 0.14 + max(-kick, 0) * 0.4;
  limbs.rightKnee = 0.14 + max(kick, 0) * 0.4;
  limbs.twist = -sin(at) * 0.72;
}

/** On the spot: the hands scull to and fro just under the water, the legs pedal. */
function treading(limbs: Limbs, stroke: number): void {
  const at = stroke * PI * 2;
  const scull = sin(at);
  limbs.leftArm = limbs.rightArm = 0.62 + cos(at) * 0.12;
  limbs.leftElbow = limbs.rightElbow = 0.5;
  limbs.leftArmSpread = limbs.rightArmSpread = 1.02 + scull * 0.34;
  limbs.leftLeg = 0.3 + scull * 0.42;
  limbs.rightLeg = 0.3 - scull * 0.42;
  limbs.leftKnee = 0.75 - scull * 0.35;
  limbs.rightKnee = 0.75 + scull * 0.35;
  limbs.twist = 0;
}

/** In a swim ring: the arms lie over it. On the way somewhere the feet beat the water behind it. */
function hanging(limbs: Limbs, stroke: number, prone: number): void {
  const at = stroke * PI * 2;
  const scull = sin(at) * 0.16;
  const kick = sin(at * 3);
  const paddle = sin(at * 0.8);
  limbs.leftArm = limbs.rightArm = lerp(0.5, 1.05, prone);
  limbs.leftArmSpread = lerp(1.05 + scull, 0.62, prone);
  limbs.rightArmSpread = lerp(1.05 - scull, 0.62, prone);
  limbs.leftElbow = limbs.rightElbow = lerp(0.7, 0.85, prone);
  limbs.leftLeg = lerp(0.7 + paddle * 0.35, -0.62 + kick * 0.38, prone);
  limbs.rightLeg = lerp(0.7 - paddle * 0.35, -0.62 - kick * 0.38, prone);
  limbs.leftKnee = lerp(0.6 - paddle * 0.3, 0.3 - kick * 0.2, prone);
  limbs.rightKnee = lerp(0.6 + paddle * 0.3, 0.3 + kick * 0.2, prone);
  limbs.twist = 0;
}

/** On land with a swim ring round the waist: both hands hold it up as they walk. */
export function holdRing(pose: PlayerPose, swing: number, share: number): void {
  pose.leftArm = lerp(pose.leftArm, 0.2 - swing * 0.12, share);
  pose.rightArm = lerp(pose.rightArm, 0.2 + swing * 0.12, share);
  pose.leftElbow = pose.rightElbow = lerp(pose.rightElbow, 0.5, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 0.8, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 0.8, share);
}

/** Blends in how somebody swims, over whatever they were doing; `share` is how much of it shows. */
export function swim(pose: PlayerPose, how: Swimming, share: number): void {
  const { surface, stroke, prone, hurry, under, ring } = how;
  breaststroke(breast, stroke);
  crawling(crawl, stroke);
  treading(tread, stroke);
  hanging(hang, stroke, prone);
  for (const limb of LIMBS) {
    const going = lerp(breast[limb], crawl[limb], hurry);
    const free = lerp(tread[limb], going, prone);
    pose[limb] = lerp(pose[limb], lerp(free, hang[limb], ring), share);
  }
  // Every pull lifts the shoulders out of the water for a breath.
  const at = stroke - Math.floor(stroke);
  const breath = smoothstep(at, 0.35, 0.6) * (1 - smoothstep(at, 0.7, 0.95)) * (1 - hurry) * prone;
  const tipped = lerp(TIPPED.upright, TIPPED.prone, prone) - breath * 0.24;
  const tip = lerp(tipped, lerp(-0.2, 0.16, prone), ring);
  const deep = lerp(HIPS.upright, HIPS.prone, prone) + sin(stroke * PI * 2) * 0.025 * (1 - prone);
  const depth = lerp(deep, RINGED.hips, ring);
  const dunked = under * DUNKED * lerp(1, RINGED.dunked, ring);
  pose.tilt = lerp(pose.tilt, -tip, share);
  // They look where they go, not at the bottom.
  pose.nod = lerp(pose.nod, tip * lerp(0.94, 0.8, hurry) + breath * 0.1, share);
  // In a crawl they breathe to one side, while that arm is in the air.
  const aside = max(-sin(stroke * PI * 2), 0) * hurry * prone * (1 - ring);
  pose.headYaw = lerp(pose.headYaw, aside * 0.8, share);
  pose.lean = lerp(pose.lean, 0, share);
  pose.offsetZ = lerp(pose.offsetZ, 0, share);
  pose.squash = lerp(pose.squash, 0, share);
  pose.bob = lerp(pose.bob, surface - depth - HIP_HEIGHT - dunked, share);
}

/** Nhảy bom: knees to the chin and arms round them, all the way down to the water. */
export function cannonball(pose: PlayerPose, share: number): void {
  pose.leftLeg = lerp(pose.leftLeg, 2.05, share);
  pose.rightLeg = lerp(pose.rightLeg, 2.05, share);
  pose.leftKnee = lerp(pose.leftKnee, 2.15, share);
  pose.rightKnee = lerp(pose.rightKnee, 2.15, share);
  pose.leftArm = lerp(pose.leftArm, 1.2, share);
  pose.rightArm = lerp(pose.rightArm, 1.2, share);
  pose.leftElbow = lerp(pose.leftElbow, 0.95, share);
  pose.rightElbow = lerp(pose.rightElbow, 0.95, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, -0.12, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, -0.12, share);
  pose.lean = lerp(pose.lean, 0.42, share);
  pose.nod = lerp(pose.nod, 0.2, share);
  pose.twist = lerp(pose.twist, 0, share);
}
