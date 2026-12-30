import type { MatchSide } from '../../../../shared/footballMatch';
import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import type { Stand } from '../group/Stand';

/** The field: its middle line runs along Z from one goal line to the other. */
export interface FootballPlacement {
  readonly x: number;
  /** The goal lines. The northern goal is the one that the reds shoot at, and whoever is alone. */
  readonly north: number;
  readonly south: number;
  readonly halfWidth: number;
  /** Where children look on from; left out where nobody does. */
  readonly fans?: readonly Stand[];
}

export const middleOf = ({ north, south }: FootballPlacement): number => (north + south) / 2;

/** How far outside the lines somebody is; negative on the field. */
export function outside(
  { x: middle, north, south, halfWidth }: FootballPlacement,
  { x, z }: Spot,
): number {
  return Math.max(Math.abs(x - middle) - halfWidth, north - z, z - south);
}

/** Nobody of the children ever leaves this while they play. */
export const rangeOf = ({ x, north, south, halfWidth }: FootballPlacement): Bounds => ({
  minX: x - halfWidth - 1,
  maxX: x + halfWidth + 1,
  minZ: north - 1,
  maxZ: south + 1,
});

/** Along Z, from the middle into the half of a side. */
export const homeward = (side: MatchSide): 1 | -1 => (side === 0 ? 1 : -1);

/** Where the first, second... of a side stand at the kick-off: across, and into their own half. */
const KICK_OFF = [
  [0.6, 3.4],
  [-2.4, 4],
  [3.2, 4.4],
  [-0.9, 6.1],
] as const;

/** Whoever has just scored stands so much farther back: the others get to the ball first. */
const GENEROUS = 1.3;

export function kickOffPlace(
  field: FootballPlacement,
  side: MatchSide,
  rank: number,
  generous = false,
): Spot {
  const [across, back] = KICK_OFF[rank % KICK_OFF.length] ?? KICK_OFF[0];
  const out = homeward(side);
  return {
    x: field.x - across * out,
    z: middleOf(field) + (back + (generous ? GENEROUS : 0)) * out,
  };
}

/** Where Tèo looks on from while the sides are even: beside the middle line, in the east. */
export const sideline = (field: FootballPlacement): Spot => ({
  x: field.x + field.halfWidth + 0.75,
  z: middleOf(field) + 0.9,
});

/** Beside a goal, clear of its post. */
const ROUND = 2.6;

/**
 * Where to go next on the way to a spot on the field: straight there, but from behind a goal round
 * its net first.
 */
export function wayOnto(field: FootballPlacement, from: Spot, to: Spot): Spot {
  const { x, north, south } = field;
  const aside = from.x - x;
  if ((from.z > north && from.z < south) || Math.abs(aside) >= ROUND - 0.1) return to;
  return { x: x + (aside < 0 ? -ROUND : ROUND), z: from.z };
}
