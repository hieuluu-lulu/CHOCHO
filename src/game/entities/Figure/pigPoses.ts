import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { aim, bend, reach } from './bending';
import { during, handTo, squat } from './stockPoses';

/**
 * What somebody goes through with a pig: washed and scratched over the boards of its sty, caught when
 * it has got out, and on the rope to the market.
 */

const { smoothstep, lerp } = MathUtils;
const { sin, abs, max, PI } = Math;

/** Over the boards of the sty as far as one gets, on the toes of one foot, the other one in the air. */
function leanOver(pose: PlayerPose, lean: number, kicks: number, share: number): void {
  bend(
    pose,
    {
      lean,
      twist: 0,
      bob: 0.02,
      offsetZ: -0.06,
      leftLeg: -0.04,
      leftKnee: 0.06,
      rightLeg: -0.62 + kicks * 0.2,
      rightKnee: 0.7 + kicks * 0.4,
    },
    share,
  );
}

/** Where the basin stands from which one takes water, beside whoever is at the sty. */
export const BASIN_STANDS = { x: -0.44, z: -0.02 } as const;
/** Water runs over the pig, then it is scrubbed, and then it shakes itself: from these shares on. */
export const WASHING = { dips: 0.05, pours: 0.13, scrubs: 0.26, shakes: 0.81 } as const;

/** Tắm heo: water out of the dipper, the loofah in lather, and duck when it shakes itself. */
export function wash(pose: PlayerPose, at: number, clock: number, share: number): void {
  const dips = during(at, 0, 0.05, 0.06, 0.12);
  const pours = during(at, 0.08, 0.14, 0.21, 0.26);
  const scrubs = during(at, 0.22, 0.3, 0.76, 0.81);
  const ducks = during(at, WASHING.shakes, 0.845, 0.95, 1);
  const rub = sin(clock * 15);
  leanOver(pose, 0.74 + scrubs * 0.06 - pours * 0.3, scrubs * rub * 0.6, share);
  bend(
    pose,
    {
      twist: scrubs * rub * 0.2,
      headYaw: scrubs * sin(clock * 3) * 0.12,
      nod: 0.34 + scrubs * rub * 0.04,
      rightArm: 2.1,
      rightElbow: 0.62,
      rightArmSpread: -0.05,
    },
    share,
  );
  handTo(pose, -1, -0.17, 0.52, -0.5, (1 - ducks) * share);
  handTo(pose, 1, 0.08 + rub * 0.13, 0.46 + rub * 0.03, -0.54 - rub * 0.04, scrubs * share);
  // Down into the basin on the left first.
  bend(pose, { lean: 0.95, twist: 0.75, nod: -0.1, rightLeg: 0.2, rightKnee: 0.5 }, dips * share);
  handTo(pose, 1, BASIN_STANDS.x + 0.2, 0.32, BASIN_STANDS.z - 0.16, dips * share);
  // Both arms over the head, on bent knees, and the face away from it.
  bend(
    pose,
    {
      lean: 0.3,
      twist: -0.55,
      headYaw: -0.7,
      nod: -0.35,
      bob: -0.11,
      offsetZ: 0.08,
      leftLeg: 0.95,
      rightLeg: 0.8,
      leftKnee: 1.5,
      rightKnee: 1.5,
      rightArm: 2.4,
      rightElbow: 1.35,
      rightArmSpread: 0.3,
      leftArm: 2.3,
      leftElbow: 1.5,
      leftArmSpread: 0.35,
    },
    ducks * share,
  );
}

/** Gãi bụng: over the boards to a belly, with quick fingers; one laughs along, and one foot kicks. */
export function scratch(pose: PlayerPose, at: number, clock: number, share: number): void {
  const on = during(at, 0.02, 0.12, 0.92, 1);
  const rub = sin(clock * 19);
  const laughs = smoothstep(at, 0.35, 0.5) * on;
  const giggle = abs(sin(clock * 9)) * laughs;
  leanOver(pose, 0.86 - giggle * 0.06, sin(clock * 9) * laughs, on * share);
  bend(
    pose,
    {
      twist: 0.2 + rub * 0.05,
      headYaw: -0.2 + sin(clock * 2.1) * 0.14,
      nod: 0.42 + giggle * 0.14,
    },
    on * share,
  );
  handTo(pose, 1, 0.07 + rub * 0.06, 0.5 + abs(rub) * 0.02, -0.56, on * share);
  handTo(pose, -1, -0.17, 0.56, -0.44, on * share);
}

/** Flat on one's belly the hips are this much lower than those of whoever stands. */
const LYING = -0.27;

/** Chụp heo: down, off with both feet, and out flat with both arms ahead like a goalkeeper. */
export function lunge(pose: PlayerPose, at: number, share: number): void {
  const winds = during(at, 0, 0.16, 0.18, 0.34);
  const flies = smoothstep(at, 0.16, 0.42);
  const lands = smoothstep(at, 0.72, 1);
  const paddles = sin(at * 40) * 0.26 * flies * (1 - lands);
  bend(
    pose,
    {
      tilt: lerp(-0.2 * winds, -1.48, flies),
      lean: 0.5 * winds + flies * 0.04,
      twist: 0,
      headYaw: 0,
      nod: lerp(0.1, 0.72, flies),
      bob: lerp(-0.12 * winds, lerp(0.16, LYING, lands), flies),
      leftArm: lerp(-0.7 * winds, 2.85, flies) + paddles * 0.3,
      rightArm: lerp(-0.7 * winds, 2.85, flies) - paddles * 0.3,
      leftElbow: 0.08,
      rightElbow: 0.08,
      leftArmSpread: 0.22,
      rightArmSpread: 0.22,
      leftLeg: lerp(0.7 * winds, -0.18, flies) + paddles,
      rightLeg: lerp(0.5 * winds, -0.18, flies) - paddles,
      leftKnee: lerp(1.1 * winds, 0.3, flies) + abs(paddles),
      rightKnee: lerp(1 * winds, 0.3, flies) + abs(paddles),
    },
    share,
  );
}

/** Face down in it, the head up, on all fours, on one's feet, and the face wiped: by these shares. */
export const SPRAWL = { looks: 0.3, kneels: 0.5, stands: 0.7, wipes: 0.76 } as const;

/** Té sấp trong bùn: a last slide, both feet in the air; phì! And a sleeve across the face. */
export function sprawl(pose: PlayerPose, at: number, share: number): void {
  const slides = 1 - smoothstep(at, 0, 0.2);
  const looks = during(at, SPRAWL.looks - 0.12, SPRAWL.looks, 0.42, SPRAWL.kneels);
  const kneels = smoothstep(at, 0.42, SPRAWL.kneels + 0.04);
  const stands = smoothstep(at, 0.56, SPRAWL.stands);
  const wipes = during(at, 0.7, SPRAWL.wipes, 0.94, 1);
  // The feet are still in the air when the rest has stopped, and then they drop.
  const heels = 1 - smoothstep(at, 0.14, 0.26);
  const shakes = sin(at * 90) * looks;
  bend(
    pose,
    {
      tilt: lerp(-1.5, 0, kneels),
      lean: lerp(lerp(0, 1.12, kneels), 0.1, stands),
      nod: lerp(lerp(0.24 * slides, 0.66, looks), 0.3, kneels) * (1 - stands * 0.7),
      headYaw: shakes * 0.3,
      twist: 0,
      bob: lerp(lerp(LYING, -0.2, kneels), 0, stands),
      offsetZ: lerp(0.14 * kneels, 0, stands),
      leftArm: lerp(lerp(2.8, 1.25, kneels), 0.35, stands),
      rightArm: lerp(lerp(2.8, 1.25, kneels), 0.35, stands),
      leftElbow: lerp(lerp(0.1, 0.05, kneels), 0.3, stands),
      rightElbow: lerp(lerp(0.1, 0.05, kneels), 0.3, stands),
      leftArmSpread: lerp(lerp(0.5, 0.1, kneels), 0.75, stands),
      rightArmSpread: lerp(lerp(0.5, 0.1, kneels), 0.75, stands),
      leftLeg: lerp(lerp(0.1, 0.24, kneels), 0, stands),
      rightLeg: lerp(lerp(0.1, 0.14, kneels), 0, stands),
      leftKnee: lerp(lerp(1.5 * heels + 0.08, 1.5, kneels), 0.12, stands),
      rightKnee: lerp(lerp(1.15 * heels + 0.08, 1.5, kneels), 0.12, stands),
    },
    share,
  );
  // The forearm goes over the face from one ear to the other, and back.
  const sweep = sin((at - SPRAWL.wipes) * PI * 13) * wipes;
  bend(
    pose,
    {
      rightArm: 0.72,
      rightElbow: 2.2,
      rightArmSpread: 1.25 - sweep * 0.16,
      twist: 0.55,
      headYaw: -0.5 + sweep * 0.34,
      nod: 0.02,
      lean: 0.06,
    },
    wipes * share,
  );
}

/** Where one's arms close round a pig that is held: it lies across them, seen from the feet. */
export const HUG = { y: 0.55, z: -0.33 } as const;

/**
 * Ôm heo: both arms round a pig that does not want to be held. It pulls one here and there, the
 * head goes back from its snout, and the knees give under the weight.
 */
export function hugPig(pose: PlayerPose, clock: number, moves: number, share: number): void {
  const tug = sin(clock * 7.3) * 0.6 + sin(clock * 11.9) * 0.4;
  const kick = max(sin(clock * 5.1), 0) ** 3;
  bend(
    pose,
    {
      lean: -0.24 - kick * 0.12,
      twist: tug * 0.24,
      headYaw: 0.42 - tug * 0.2,
      nod: 0.34 + kick * 0.16,
      bob: -0.045 + abs(tug) * 0.018,
      offsetZ: 0.03,
    },
    share,
  );
  pose.leftKnee += (0.34 + max(tug, 0) * 0.2) * share;
  pose.rightKnee += (0.34 + max(-tug, 0) * 0.2) * share;
  pose.leftLeg += (0.24 - moves * 0.06) * share;
  pose.rightLeg += (0.1 - moves * 0.04) * share;
  reach(pose, share, (side) => {
    aim(side * 0.11 + tug * 0.04, HUG.y + side * 0.05 + tug * side * 0.03, HUG.z - 0.02);
  });
}

/** It is over the boards by this share of it; then it is pushed from behind. */
export const PUSHED = { over: 0.34, in: 0.72 } as const;

/** Đẩy vô chuồng: down with it over the boards, both palms on its behind, and the hands wiped. */
export function pushIn(pose: PlayerPose, at: number, clock: number, share: number): void {
  const lowers = smoothstep(at, 0, PUSHED.over);
  const pushes = during(at, PUSHED.over - 0.04, 0.46, PUSHED.in, 0.8);
  const wipes = during(at, 0.78, 0.86, 0.95, 1);
  const shove = sin(at * PI * 14) * 0.5 + 0.5;
  bend(
    pose,
    {
      lean: lerp(-0.2, 0.72, lowers) * (1 - wipes) + pushes * (0.12 + shove * 0.14),
      tilt: -0.12 * pushes,
      twist: 0,
      headYaw: 0,
      nod: 0.1 + pushes * 0.12 + wipes * 0.12,
      leftLeg: 0.2 + pushes * 0.42,
      leftKnee: 0.35 + pushes * 0.45,
      rightLeg: 0.1 - pushes * (0.5 + shove * 0.1),
      rightKnee: 0.35 - pushes * 0.1,
      bob: -0.04 - pushes * 0.05,
    },
    share,
  );
  reach(pose, share * (1 - wipes), (side) => {
    aim(
      side * 0.11,
      lerp(HUG.y, 0.36, lowers) + pushes * 0.03,
      lerp(HUG.z, -0.42, lowers) - pushes * shove * 0.05,
    );
  });
  // That is that: one palm wipes the other, and the other way round.
  const slap = sin(clock * 17);
  reach(pose, share * wipes, (side) => {
    aim(side * 0.045, 0.62 + side * slap * 0.055, -0.29);
  });
}

/** Cột dây: on one's heels beside it, a loop, a knot, and one pull to see that it holds. */
export function tieRope(pose: PlayerPose, at: number, clock: number, share: number): void {
  const down = during(at, 0, 0.16, 0.88, 1);
  const pulls = during(at, 0.7, 0.76, 0.82, 0.88);
  const beat = clock * 9;
  squat(pose, 0.5 - pulls * 0.2, down * share);
  bend(pose, { nod: 0.04, headYaw: 0, twist: sin(beat) * 0.05 }, down * share);
  reach(pose, down * share, (side) => {
    aim(
      side * (0.05 + pulls * 0.15 + abs(sin(beat)) * 0.03),
      0.36 + side * sin(beat) * 0.035,
      -0.36 + sin(beat + side) * 0.02 + pulls * 0.06,
    );
  });
}

/**
 * Dắt heo: ahead of it with the rope in the right hand. As long as it comes along that is a walk; once
 * it stands and roots, `taut` goes to 1, and they pull with all their weight and look back at it.
 */
export function leadPig(pose: PlayerPose, clock: number, taut: number, share: number): void {
  const heave = max(sin(clock * 5.2), 0) * taut;
  bend(
    pose,
    {
      rightArm: lerp(-0.42, -0.95, taut),
      rightElbow: lerp(0.42, 0.06, taut),
      rightArmSpread: lerp(0.34, 0.5, taut),
    },
    share,
  );
  bend(
    pose,
    {
      lean: 0.5 + heave * 0.16,
      tilt: -0.16 - heave * 0.08,
      twist: 0.5,
      headYaw: -1.05,
      nod: 0.1,
      leftArm: 0.9,
      leftElbow: 0.7,
      leftArmSpread: 0.6,
      leftLeg: 0.62 + heave * 0.1,
      leftKnee: 0.75,
      rightLeg: -0.38,
      rightKnee: 0.25,
      bob: -0.05,
    },
    share * taut * 0.92,
  );
  // One look over the shoulder now and then, to see that it is still there.
  const looks = max(sin(clock * 0.9), 0) ** 6 * (1 - taut);
  bend(pose, { headYaw: -0.95, twist: pose.twist - 0.2 }, looks * share);
}
