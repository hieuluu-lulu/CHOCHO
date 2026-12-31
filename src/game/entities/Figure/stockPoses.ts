import { MathUtils } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { aim, bend, reach, wanted } from './bending';
import { putHand } from './putHand';

/**
 * How people move who look after hens, ducks and pigs behind their house. Each is laid over a pose:
 * `at` is how far it has got, from 0 to 1, and `share` how much of it shows. What one does with a pig
 * that is out of its sty is in `pigPoses.ts`.
 */

const { smoothstep, lerp } = MathUtils;
const { sin, cos, abs, max, PI } = Math;

/** Up between `a` and `b`, and down again between `c` and `d`. */
export const during = (at: number, a: number, b: number, c: number, d: number): number =>
  smoothstep(at, a, b) * (1 - smoothstep(at, c, d));

const ARM = {
  left: ['leftArm', 'leftElbow', 'leftArmSpread'],
  right: ['rightArm', 'rightElbow', 'rightArmSpread'],
} as const;
const held = [0, 0, 0];

/** One hand goes `share` of the way to a spot, seen from between the feet: right, up, and back. */
export function handTo(
  pose: PlayerPose,
  side: -1 | 1,
  x: number,
  y: number,
  z: number,
  share: number,
): void {
  if (share <= 0) return;
  const joints = side < 0 ? ARM.left : ARM.right;
  joints.forEach((joint, index) => (held[index] = pose[joint]));
  aim(x, y, z);
  putHand(pose, side, wanted);
  joints.forEach((joint, index) => (pose[joint] = lerp(held[index] ?? 0, pose[joint], share)));
}

/** On one's heels, both feet on the ground, bent forward so far. */
export function squat(pose: PlayerPose, lean: number, share: number): void {
  bend(
    pose,
    {
      lean,
      twist: 0,
      bob: -0.175,
      offsetZ: 0.07,
      leftLeg: 1.5,
      rightLeg: 1.18,
      leftKnee: 2.12,
      rightKnee: 2.1,
    },
    share,
  );
}

/** Where the left hand has the flat basket with the grain: by its rim, before the left hip. */
export const ON_HIP = { x: -0.37, y: 0.57, z: -0.2 } as const;

/** With a flat basket on the hip, whatever else they do. */
export function holdBasket(pose: PlayerPose, share: number): void {
  handTo(pose, -1, ON_HIP.x, ON_HIP.y, ON_HIP.z, share);
}

/** What lies on the ground to one's left is in the hand from this share of it on, until that one. */
export const LIFTED = [0.08, 0.93] as const;
/** Down there, seen from between the feet: baskets have their place beside whoever uses them. */
export const AT_FEET = { x: -0.4, z: -0.16 } as const;

/** Bends down to the left for a basket, and once more at the end to put it back. */
function fetch(pose: PlayerPose, at: number, share: number): void {
  const [up, down] = LIFTED;
  const dips = max(during(at, 0, up, up + 0.01, up + 0.1), during(at, down - 0.09, down, 0.94, 1));
  if (dips * share <= 0) return;
  squat(pose, 0.8, dips * 0.75 * share);
  bend(pose, { twist: -0.25, headYaw: 0.3, nod: -0.2 }, dips * share);
  handTo(pose, -1, AT_FEET.x + 0.02, 0.13, AT_FEET.z, dips * share);
}

/** A handful of grain leaves the hand between these shares of it, seen as a whole. */
export const STREWN = [0.46, 0.66] as const;
/** From the moment at which the basket is on the hip until it goes back down. */
const THROW = { from: 0.18, lasts: 0.66 } as const;

/** Vãi thóc: into the basket on the hip, and out in a wide arc from there to the other side. */
export function strew(pose: PlayerPose, at: number, share: number): void {
  const turn = MathUtils.clamp((at - THROW.from) / THROW.lasts, 0, 1);
  const dips = during(turn, 0, 0.18, 0.26, 0.42);
  const flings = smoothstep(turn, 0.34, 0.74);
  const rests = smoothstep(turn, 0.86, 1);
  const twist = lerp(lerp(0.75, -0.55, flings), 0, rests) * smoothstep(turn, 0, 0.1);
  const goes = during(turn, 0.34, 0.62, 0.86, 1);
  bend(
    pose,
    {
      twist,
      headYaw: -twist * 0.55,
      lean: 0.16 + dips * 0.14 + goes * 0.1,
      nod: -0.12 - dips * 0.22 + goes * 0.08,
      leftLeg: 0.34 * goes,
      leftKnee: 0.12 + 0.2 * goes,
      rightLeg: -0.24 * goes,
      rightKnee: 0.12 + 0.16 * goes,
      bob: -0.02 - dips * 0.02,
      // Out flat from the shoulder, the hand open at the end of it.
      rightArm: lerp(1.1, 1.42, flings),
      rightElbow: lerp(1.15, 0.1, smoothstep(flings, 0, 0.7)),
      rightArmSpread: lerp(-0.55, 1.35, flings),
    },
    share,
  );
  handTo(pose, 1, -0.12, 0.6, -0.27, dips * share);
  handTo(pose, 1, 0.24, 0.5, -0.16, rests * share);
  holdBasket(pose, share);
  fetch(pose, at, share);
}

/** Where the bucket stands that is filled, or that somebody has put down beside them. */
export const BUCKET_STANDS = { x: 0.33, z: -0.28 } as const;
/** The dipper lies on the ground before the jar. */
export const DIPPER_LIES = { x: -0.14, z: -0.33 } as const;
/** So many dippers of bran go into it; each of them slides out at about this share of its turn. */
export const SCOOPS = 2;
export const SCOOP = { from: 0.12, lasts: 0.39, slides: 0.72 } as const;

/** Múc cám: deep into the jar with the dipper, up with it, and over the bucket. */
export function ladle(pose: PlayerPose, at: number, share: number): void {
  const { from, lasts } = SCOOP;
  const all = MathUtils.clamp((at - from) / lasts, 0, SCOOPS);
  const turn = all >= SCOOPS ? 1 : all % 1;
  const digs = during(turn, 0.02, 0.24, 0.34, 0.5);
  const pours = during(turn, 0.46, 0.68, 0.84, 1);
  const stirs = sin(turn * PI * 10) * 0.03 * digs;
  bend(
    pose,
    {
      lean: 0.32 + digs * 0.36 + pours * 0.08,
      twist: 0.12 - digs * 0.05 - pours * 0.72,
      headYaw: pours * 0.12,
      nod: -0.26 - digs * 0.1 - pours * 0.12,
      leftLeg: 0.24,
      leftKnee: 0.34 + digs * 0.18,
      rightLeg: -0.06,
      rightKnee: 0.24 + digs * 0.2,
      bob: -0.03 - digs * 0.03,
      // The arm comes high for the bran to slide out.
      rightArm: 1.15 + pours * 0.5,
      rightElbow: 0.75 + pours * 0.5,
      rightArmSpread: 0.05,
    },
    share,
  );
  // Over the rim, and down into it as far as the dipper goes.
  handTo(pose, 1, 0.05 + stirs, 0.655 + abs(stirs) * 0.6, -0.46, digs * share);
  // The other hand pushes the lid aside, and has hold of the rim after that.
  const pushes = during(at, 0.08, 0.12, 0.17, 0.24);
  handTo(pose, -1, -0.17, 0.65, -0.46 - pushes * 0.16, share * (1 - pours * 0.6));
  const [up, down] = LIFTED;
  const bends = max(during(at, 0, up, up + 0.01, from), during(at, 0.9, down, 0.94, 1));
  squat(pose, 0.8, bends * 0.75 * share);
  bend(pose, { twist: 0.3 }, bends * share);
  handTo(pose, 1, DIPPER_LIES.x - 0.02, 0.12, DIPPER_LIES.z + 0.02, bends * share);
}

/**
 * Xách lồng: the bamboo cage hangs from the left hand, held up clear of the ground and of the knees,
 * and as still as one can walk: there is somebody in it.
 */
export function carryCage(pose: PlayerPose, stride: number, moves: number, share: number): void {
  const step = sin(stride) * moves;
  bend(
    pose,
    {
      leftArm: 0.12 - step * 0.05,
      leftElbow: 0.92 + abs(step) * 0.05,
      leftArmSpread: 0.42,
      twist: pose.twist * 0.4 + 0.08,
    },
    share,
  );
  // The other arm balances it.
  pose.rightArmSpread += 0.16 * share;
}

/** The bucket hangs from the right hand like a stone: all the weight on that side, in small steps. */
export function carryBucket(
  pose: PlayerPose,
  stride: number,
  moves: number,
  heavy: number,
  share: number,
): void {
  const step = sin(stride);
  const sags = abs(cos(stride)) * moves;
  bend(
    pose,
    {
      rightArm: 0.1 - step * 0.08 * moves,
      rightElbow: 0.34 + sags * 0.08,
      rightArmSpread: 0.24,
      // The other one is thrown out for balance.
      leftArm: 0.12 + step * 0.16 * moves,
      leftElbow: lerp(0.3, 0.22, heavy),
      leftArmSpread: lerp(0.4, 1.12, heavy),
      lean: 0.06 + 0.1 * heavy,
      twist: -0.16 * heavy + step * 0.1 * moves,
      headYaw: 0.1 * heavy,
      nod: 0.05 * heavy,
    },
    share,
  );
  // Knees that give a little under it with every step.
  pose.leftKnee += 0.2 * heavy * share * (0.5 + 0.5 * sags);
  pose.rightKnee += 0.26 * heavy * share * (0.5 + 0.5 * sags);
  pose.bob -= (0.012 + sags * 0.022) * heavy * share;
}

/** The bran runs out of the bucket between these shares of it. */
export const POURED = [0.32, 0.74] as const;

/** Đổ cám: up with it by both its sides and over the wall, tipped into the trough, and shaken out. */
export function pourOut(pose: PlayerPose, at: number, share: number): void {
  const lifts = during(at, 0, 0.2, 0.86, 1);
  const tips = during(at, 0.16, 0.36, 0.76, 0.9);
  const shakes = sin(at * 74) * 0.05 * during(at, 0.48, 0.52, 0.68, 0.74);
  bend(
    pose,
    {
      lean: 0.1 + lifts * 0.1 + tips * 0.26,
      twist: 0,
      nod: -0.2 - tips * 0.06,
      // On tiptoe: it has to get over the wall, and it is heavy.
      leftLeg: 0.2 - lifts * 0.1,
      leftKnee: 0.3 - lifts * 0.2,
      rightLeg: -0.1 * lifts,
      rightKnee: 0.12,
      bob: -0.02 + lifts * 0.045,
      rightArm: lerp(lerp(0.3, 1.1, lifts), 1.7, tips) + shakes,
      rightElbow: lerp(lerp(0.4, 0.42, lifts), 0.66, tips) + shakes,
      rightArmSpread: 0.02,
      leftArm: lerp(lerp(0.45, 1.1, lifts), 1.7, tips) + shakes,
      leftElbow: lerp(lerp(0.6, 0.42, lifts), 0.66, tips) + shakes,
      leftArmSpread: 0.02,
    },
    share,
  );
}

/** The straw hat has to get in under the thatch: a step back, and with bent knees below the eaves. */
function duckUnder(pose: PlayerPose, goes: number, share: number): void {
  bend(
    pose,
    {
      bob: -0.012 - goes * 0.13,
      offsetZ: 0.13 - goes * 0.1,
      leftLeg: 0.07 + goes * 0.95,
      rightLeg: 0.07 + goes * 0.6,
      leftKnee: 0.14 + goes * 1.4,
      rightKnee: 0.14 + goes * 1.3,
    },
    share,
  );
}

/**
 * Lượm trứng: the whole arm goes into the straw, and feels about in there with the face turned away;
 * out it comes with an egg, which is held up into the light, turned to `aside`: 1 for the left, where
 * whoever looks on stands, and -1 for the right. `high` is where the straw lies.
 */
export function gather(
  pose: PlayerPose,
  at: number,
  high: number,
  aside: number,
  share: number,
): void {
  const goes = during(at, 0.12, 0.24, 0.35, 0.43);
  const feels = during(at, 0.22, 0.25, 0.33, 0.37);
  const shows = during(at, 0.4, 0.48, 0.62, 0.7);
  const lays = during(at, 0.64, 0.74, 0.8, 0.88);
  const busy = during(at, 0.36, 0.44, 0.8, 0.88);
  const low = 1 - smoothstep(high, 0.25, 0.5);
  if (low > 0) squat(pose, 0.42, low * share);
  else duckUnder(pose, goes, share);
  bend(
    pose,
    {
      lean: 0.14 + goes * (0.2 + low * 0.36),
      twist: goes * 0.55 + shows * aside * 0.85 + lays * 0.6,
      // The cheek is against the wall: one sees with one's fingers in there.
      headYaw: goes * 0.75 + shows * aside * 0.55 - lays * 0.35,
      nod: shows * 0.24 + goes * 0.12 - lays * 0.3,
      // Only an arm that is bent has found something, see `showEgg`.
      rightArm: lerp(0.35, 1.35, busy),
      rightElbow: lerp(0.4, 1.2, busy),
      rightArmSpread: 0.1,
    },
    share,
  );
  const x = 0.03 + sin(at * 62) * 0.045 * feels;
  handTo(pose, 1, x, max(high + 0.03, 0.12), low > 0 ? -0.4 : -0.5, goes * share);
  handTo(pose, 1, 0.13 - aside * 0.18, 0.76 - low * 0.16, -0.05 - aside * 0.16, shows * share);
  holdBasket(pose, share * (1 - low * 0.4));
  handTo(pose, 1, -0.1, 0.62 - low * 0.16, -0.27, lays * share);
  fetch(pose, at, share);
}

/** Để gà ấp: both hands slowly in under her, slowly out again; and hush, with a finger on the lips. */
export function brood(
  pose: PlayerPose,
  at: number,
  high: number,
  aside: number,
  share: number,
): void {
  const goes = during(at, 0.04, 0.32, 0.46, 0.62);
  const hush = during(at, 0.62, 0.74, 0.92, 1);
  if (high > 0.25) duckUnder(pose, goes, share);
  bend(
    pose,
    {
      lean: 0.16 + goes * 0.26,
      twist: hush * (0.2 + aside * 0.5),
      headYaw: hush * aside * 0.5,
      nod: goes * 0.06 - hush * 0.12,
    },
    share,
  );
  reach(pose, goes * share, (side) => {
    aim(side * 0.1, max(high + 0.05, 0.14), -0.44);
  });
  // As for a whistle, but with one finger: the shoulder has to come forward for it.
  bend(pose, { rightArm: 0.64, rightElbow: 2.24, rightArmSpread: 1.3 }, hush * share);
  bend(pose, { leftArm: 0.5, leftElbow: 0.9, leftArmSpread: 0.6 }, hush * share);
}

/** Where the bamboo cage stands that is opened, seen from between the feet. */
export const CAGE_STANDS = { x: -0.04, z: -0.52 } as const;
/** It is on the ground, and open, by these shares of it. */
export const UNCAGED = { stands: 0.16, open: 0.36 } as const;

/** Mở lồng: down with the cage, the lid back, and a hand on either side of it: out with you! */
export function uncage(pose: PlayerPose, at: number, clock: number, share: number): void {
  const down = during(at, 0, 0.14, 0.86, 1);
  const opens = during(at, 0.17, 0.22, 0.34, 0.42);
  const shoos = during(at, 0.4, 0.5, 0.82, 0.9);
  const beat = sin(clock * 11);
  squat(pose, 0.55, down * share);
  bend(
    pose,
    {
      nod: 0.02 + shoos * 0.12,
      headYaw: shoos * sin(clock * 2.4) * 0.2,
      leftArm: 0.5,
      rightArm: 0.5,
      leftElbow: 0.4,
      rightElbow: 0.4,
    },
    share * down,
  );
  const { x, z } = CAGE_STANDS;
  handTo(pose, -1, x - 0.16, 0.34, z + 0.14, down * share);
  // The lid goes up at its right edge, and over to the left.
  const lifts = smoothstep(at, UNCAGED.stands, UNCAGED.open);
  handTo(pose, 1, x + 0.17 - lifts * 0.2, 0.3 + lifts * 0.2, z + 0.06, opens * share);
  // Both hands wave them out: go on, that is where you live now.
  handTo(pose, 1, x + 0.24, 0.36 + beat * 0.05, z + 0.1 - beat * 0.06, shoos * share);
  handTo(pose, -1, x - 0.24, 0.36 - beat * 0.05, z + 0.12 + beat * 0.06, shoos * share);
}

/** One has it between these shares: caught, lifted, and let down into the cage at one's left. */
export const CAUGHT = { shut: 0.5, lifted: 0.64, inside: 0.82 } as const;
export const CAGE_BESIDE = { x: -0.42, z: -0.2 } as const;

/**
 * Bắt gà bỏ lồng: a few grains on the palm, the other arm ready behind its back, a snap; up with it at
 * arm's length while it beats its wings, and in.
 */
export function intoCage(pose: PlayerPose, at: number, clock: number, share: number): void {
  const wide = during(at, 0, 0.16, 0.36, 0.46);
  const grabs = during(at, 0.38, CAUGHT.shut - 0.02, 0.53, CAUGHT.lifted);
  const lifts = during(at, 0.53, CAUGHT.lifted, 0.67, 0.78);
  const puts = during(at, 0.68, 0.79, 0.83, 0.9);
  const shuts = during(at, 0.84, 0.91, 0.94, 1);
  const beat = sin(clock * 27) * lifts;
  squat(pose, 0.6, max(wide * 0.75, grabs, puts * 0.9, shuts * 0.85) * share);
  bend(
    pose,
    {
      lean: 0.2 + grabs * 0.62 + (puts + shuts) * 0.4 - lifts * 0.3,
      twist: beat * 0.12 - (puts + shuts) * 0.42,
      headYaw: lifts * 0.35 + beat * 0.1,
      nod: lifts * 0.2 - wide * 0.1,
      leftArm: 1.2,
      rightArm: 1.2,
      leftElbow: 0.5,
      rightElbow: 0.5,
      leftArmSpread: 1.05 * wide,
      rightArmSpread: 0,
    },
    share,
  );
  // Come, come: it is shaken a little, so that she hears it.
  handTo(pose, 1, 0.1, 0.27 + sin(clock * 16) * 0.012, -0.44, wide * share);
  reach(pose, grabs * share, (side) => {
    aim(side * 0.1, 0.16, -0.42);
  });
  reach(pose, lifts * share, (side) => {
    aim(side * 0.1 + beat * 0.03, 0.8 + beat * 0.03, -0.36);
  });
  const { x, z } = CAGE_BESIDE;
  reach(pose, puts * share, (side) => {
    aim(x + 0.1 + side * 0.07, 0.36, z);
  });
  reach(pose, shuts * share, (side) => {
    aim(x + 0.1 + side * 0.06, 0.32, z);
  });
}

/** Lùa về chuồng: the pole level in both hands, to and fro behind them, in wide short steps. */
export function drive(pose: PlayerPose, clock: number, moves: number, share: number): void {
  const sweep = sin(clock * 2.1);
  const taps = max(sin(clock * 4.2), 0) * (1 - moves * 0.5);
  bend(
    pose,
    {
      lean: 0.2,
      twist: sweep * 0.34,
      headYaw: -sweep * 0.2,
      nod: -0.12,
      bob: -0.025,
    },
    share,
  );
  pose.leftKnee += 0.14 * share;
  pose.rightKnee += 0.14 * share;
  reach(pose, share, (side) => {
    const turn = sweep * 0.34;
    // Round with the shoulders, and one end of it dips to the ground.
    aim(
      side * 0.2 * cos(turn) - sin(turn) * 0.27,
      0.52 + side * sweep * 0.05 - taps * 0.02,
      -0.27 * cos(turn) - side * 0.2 * sin(turn),
    );
  });
}
