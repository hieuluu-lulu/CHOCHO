import type { Bounds } from '../../physics/CollisionWorld';

/** The bank of a ditch or a canal, seen in a cut across it. */
export interface Bank {
  /** How high its crest stands over the land. */
  readonly height: number;
  /** Its foot lies so far outside of what was dug, and its crest reaches so far into that. */
  readonly out: number;
  readonly lip: number;
  /** How steeply it falls off from there to the water and on to the bed, in meters per meter. */
  readonly fall: number;
}

/**
 * A canal or a ditch dug into the land, with a bank along either side. At its ends it is open:
 * there it runs into another one, or into the wall of a culvert.
 */
export interface Channel extends Bounds {
  /** How far below the land its bed lies. */
  readonly depth: number;
  readonly bank: Bank;
}

/** Where water stands in canals and ditches: well below the roads, which run over the culverts. */
export const CANAL_LEVEL = -0.38;
/** The outer side of a bank rises over this share of the way from its foot to its middle. */
const OUTER_SIDE = 0.7;
/** Towards its ends a bank gets lower over so many meters. */
const RUN_OUT = 1;
/** Narrower than this it is a ditch, with a low and steep bank. */
const DITCH = 2;
const LOW: Bank = { height: 0.08, out: 0.34, lip: 0.07, fall: 2.4 };
const HIGH: Bank = { height: 0.16, out: 0.55, lip: 0.14, fall: 1.35 };

const liesAlongX = ({ minX, maxX, minZ, maxZ }: Bounds): boolean => maxX - minX >= maxZ - minZ;

export const bankFor = ({ minX, maxX, minZ, maxZ }: Bounds): Bank =>
  Math.min(maxX - minX, maxZ - minZ) < DITCH ? LOW : HIGH;

/** How far inside of what was dug the water begins. */
export const waterlineOf = ({ height, lip, fall }: Bank): number =>
  lip + (height - CANAL_LEVEL) / fall;

/** How far a spot lies within its sides, negative beyond them; -Infinity before or after its ends. */
export function insideOf(channel: Bounds, x: number, z: number): number {
  const { minX, maxX, minZ, maxZ } = channel;
  if (liesAlongX(channel)) return x < minX || x > maxX ? -Infinity : Math.min(z - minZ, maxZ - z);
  return z < minZ || z > maxZ ? -Infinity : Math.min(x - minX, maxX - x);
}

/** Height of the bank so far inside of what was dug, at a spot of it. */
export function crestAt(channel: Channel, inside: number, x: number, z: number): number {
  const { height, out } = channel.bank;
  const share = clamp01((inside + out) / (out * OUTER_SIDE));
  const { minX, maxX, minZ, maxZ } = channel;
  const toEnd = liesAlongX(channel) ? Math.min(x - minX, maxX - x) : Math.min(z - minZ, maxZ - z);
  return share * share * (3 - 2 * share) * height * clamp01(toEnd / RUN_OUT);
}

/** How high the ground may be at most so far inside: from the lip on down to the bed. */
export function bedAt({ bank, depth }: Channel, inside: number): number {
  if (inside <= bank.lip) return Infinity;
  return Math.max(bank.height - (inside - bank.lip) * bank.fall, -depth);
}

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

/** How far inside its bounds a spot lies; negative outside of them. */
export const depthInBounds = ({ minX, maxX, minZ, maxZ }: Bounds, x: number, z: number): number =>
  Math.min(x - minX, maxX - x, z - minZ, maxZ - z);

/** Where one opens into another it is dug on into that, so that no bank is left in between. */
const JOINT = 1.7;
/** As close as this to an end lies whatever it opens into. */
const TOUCH = 0.3;

/** What was dug, with those ends lengthened that open into another one. */
export function joinChannels<T extends Bounds>(waters: readonly T[]): T[] {
  return waters.map((water) => {
    const { minX, maxX, minZ, maxZ } = water;
    const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
    const goesOn = (atX: number, atZ: number): boolean =>
      waters.some((other) => other !== water && depthInBounds(other, atX, atZ) > 0);
    if (liesAlongX(water))
      return {
        ...water,
        minX: goesOn(minX - TOUCH, z) ? minX - JOINT : minX,
        maxX: goesOn(maxX + TOUCH, z) ? maxX + JOINT : maxX,
      };
    return {
      ...water,
      minZ: goesOn(x, minZ - TOUCH) ? minZ - JOINT : minZ,
      maxZ: goesOn(x, maxZ + TOUCH) ? maxZ + JOINT : maxZ,
    };
  });
}
