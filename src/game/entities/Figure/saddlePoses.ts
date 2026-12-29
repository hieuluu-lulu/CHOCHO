import { MathUtils } from 'three';
import { BICYCLE_SHAPE } from '../Bicycle/bicycleShape';
import type { PlayerPose } from '../Player/PlayerAnimator';
import {
  FOOT_FORWARD,
  HAND_DROP,
  HIP_HEIGHT,
  SEAT_DEPTH,
  SHIN_LENGTH,
  SHOULDER_HEIGHT,
  SHOULDER_X,
  THIGH_LENGTH,
  UPPER_ARM_LENGTH,
} from '../Player/playerRig';
import { limb, solveLimb } from './limb';

/** What somebody does on a bicycle besides pedalling, each from 0 to 1. */
export interface Cycling {
  /** Out of the saddle, with the whole weight on the pedals. */
  readonly risen: number;
  /** Astride with one foot on the ground, to wait; and leaning into it, about to push off. */
  readonly footed: number;
  readonly braced: number;
  /** A look back over the left shoulder at whoever comes behind, with a laugh and a wave. */
  readonly glance: number;
  /** Both hands off the bar and up in the air. */
  readonly cheer: number;
  /** Out of breath: the head hangs, and the shoulders heave. */
  readonly spent: number;
  /** For whatever goes on by itself, in seconds. */
  readonly clock: number;
}

/** Where the pedals are, how far the bar is turned, and how fast it all goes, 0 to 1. */
export interface Pedalling {
  readonly crank: number;
  readonly steering: number;
  readonly effort: number;
}

const { lerp } = MathUtils;
const { sin, cos } = Math;
const { crank: CRANK, saddle: SADDLE, grip: GRIP, steeringLock: LOCK } = BICYCLE_SHAPE;

/** Just pedalling. */
export const AT_EASE: Cycling = {
  ...{ risen: 0, footed: 0, braced: 0, glance: 0, cheer: 0, spent: 0, clock: 0 },
};

/** The hips sit this high above where the bicycle is, on the saddle. */
export const SEATED_HIPS = SADDLE.y + SEAT_DEPTH;
/** Up on the pedals: over the cranks, and as high as the lower leg reaches. */
const RISEN = { y: 0.548, z: 0.05, lean: 0.52 } as const;
/** Astride before the saddle, over the low frame, as high as a leg is long. */
const ASTRIDE = { y: 0.4, z: 0.015, lean: 0.06, braced: 0.3 } as const;
/** Where the left foot stands then, a little ahead and beside the pedal. */
const GROUNDED = { y: 0.006, z: -0.075 } as const;
/** How far the rider leans over the handlebar, at rest and at full speed. */
const RIDE_LEAN = [0.16, 0.3] as const;
/** At the line the right pedal is up and ahead, for the first push. */
export const READY_CRANK = 0.85;

/** How far bicycle and rider go from side to side when somebody stands on the pedals. */
export const swayOf = (crank: number, risen: number): number => sin(crank) * 0.085 * risen;

/**
 * In the saddle, or out of it: hips where they belong, feet on the pedals wherever those are, or
 * one on the ground, and hands on the grips as the handlebar turns. Blended in over whatever the
 * legs and arms were doing.
 */
export function sitInSaddle(
  pose: PlayerPose,
  { crank, steering, effort }: Pedalling,
  how: Cycling,
  share: number,
): void {
  const { risen, footed, braced, glance, spent, clock } = how;
  const heave = sin(clock * 9) * spent;
  let hipsY = lerp(SEATED_HIPS, RISEN.y + cos(crank * 2) * 0.012, risen);
  let hipsZ = lerp(SADDLE.z, RISEN.z, risen);
  hipsY = lerp(hipsY, ASTRIDE.y, footed);
  hipsZ = lerp(hipsZ, ASTRIDE.z, footed);
  let lean = lerp(lerp(...RIDE_LEAN, effort), RISEN.lean, risen);
  lean = lerp(lean, lerp(ASTRIDE.lean, ASTRIDE.braced, braced), footed);
  lean += spent * 0.14 + heave * 0.045 - glance * 0.12;

  pose.bob = lerp(pose.bob, hipsY - HIP_HEIGHT, share);
  pose.offsetZ = hipsZ * share;
  pose.lean = lerp(pose.lean, lean, share);
  const twist = steering * 0.12 + sin(crank) * 0.1 * risen + glance * 0.42;
  pose.twist = lerp(pose.twist, twist, share);
  pose.nod = lerp(pose.nod, risen * 0.2 - spent * 0.3 + footed * braced * 0.12, share);
  pose.headYaw = lerp(pose.headYaw, 1.15, glance * share);

  for (const side of [1, -1] as const) {
    // The right pedal is up when the cranks are at 0, and comes forward from there.
    const turn = crank + (side === 1 ? 0 : Math.PI);
    let footY = CRANK.y + cos(turn) * CRANK.length + 0.012;
    let footZ = CRANK.z - sin(turn) * CRANK.length;
    if (side === -1) {
      footY = lerp(footY, GROUNDED.y, footed);
      footZ = lerp(footZ, GROUNDED.z, footed);
    }
    solveLimb(hipsY - footY, hipsZ - (footZ + FOOT_FORWARD), THIGH_LENGTH, SHIN_LENGTH, true);
    const leg = side === 1 ? 'right' : 'left';
    pose[`${leg}Leg`] = lerp(pose[`${leg}Leg`], limb.root, share);
    pose[`${leg}Knee`] = lerp(pose[`${leg}Knee`], limb.bend, share);

    // Turning the bar to the left brings the left grip back and the right one forward.
    const gripZ = GRIP.z - sin(steering * LOCK) * GRIP.x * side;
    const shoulderY = hipsY + cos(lean) * SHOULDER_HEIGHT;
    // Whoever looks back over the left shoulder has the right one ahead.
    const shoulderZ = hipsZ - sin(lean) * SHOULDER_HEIGHT - sin(twist) * SHOULDER_X * side;
    solveLimb(shoulderY - GRIP.y, shoulderZ - gripZ, UPPER_ARM_LENGTH, HAND_DROP, false);
    // The arm hangs from a body that leans forward, which takes that much off its swing.
    pose[`${leg}Arm`] = lerp(pose[`${leg}Arm`], limb.root + lean, share);
    pose[`${leg}Elbow`] = lerp(pose[`${leg}Elbow`], limb.bend, share);
    const spread = Math.asin((GRIP.x - SHOULDER_X) / (UPPER_ARM_LENGTH + HAND_DROP));
    // Elbows out, for whoever pulls at the bar.
    pose[`${leg}ArmSpread`] = lerp(pose[`${leg}ArmSpread`], spread + risen * 0.1, share);
  }
  if (glance > 1e-3) waveBack(pose, clock, glance * share);
  if (how.cheer > 1e-3) letGo(pose, clock, how.cheer * share);
}

/** The left hand comes off the bar, for whoever is behind: catch me if you can. */
function waveBack(pose: PlayerPose, clock: number, share: number): void {
  pose.leftArm = lerp(pose.leftArm, -0.35, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 1.75 + sin(clock * 13) * 0.32, share);
  pose.leftElbow = lerp(pose.leftElbow, 0.35, share);
}

/** Look, no hands! */
function letGo(pose: PlayerPose, clock: number, share: number): void {
  const shake = sin(clock * 15) * 0.16;
  pose.lean = lerp(pose.lean, -0.05, share);
  pose.nod = lerp(pose.nod, 0.2, share);
  pose.leftArm = lerp(pose.leftArm, 0.15, share);
  pose.rightArm = lerp(pose.rightArm, 0.15, share);
  pose.leftElbow = lerp(pose.leftElbow, 0.18, share);
  pose.rightElbow = lerp(pose.rightElbow, 0.18, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 2.5 + shake, share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, 2.5 - shake, share);
}

/**
 * A glass of nước mía in the right hand, up to the mouth and down again: `sip` from 0 to 1, over
 * whatever they were doing.
 */
export function drinkUp(pose: PlayerPose, sip: number, share: number): void {
  pose.rightArm = lerp(pose.rightArm, lerp(0.72, 1.42, sip), share);
  pose.rightElbow = lerp(pose.rightElbow, lerp(1.05, 1.72, sip), share);
  pose.rightArmSpread = lerp(pose.rightArmSpread, lerp(-0.05, -0.34, sip), share);
  pose.leftArm = lerp(pose.leftArm, -0.28, share);
  pose.leftElbow = lerp(pose.leftElbow, 1.35, share);
  pose.leftArmSpread = lerp(pose.leftArmSpread, 0.6, share);
  pose.lean = lerp(pose.lean, -0.05 - sip * 0.09, share);
  pose.nod = lerp(pose.nod, 0.02 + sip * 0.26, share);
}
