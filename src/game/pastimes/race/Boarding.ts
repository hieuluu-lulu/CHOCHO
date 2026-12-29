import { MathUtils } from 'three';
import type { RaceSide } from '../../../../shared/boatRace';
import type { Spot } from '../../navigation/Spot';
import type { RacePlace } from './RacePlace';

/** Somewhere in a boat, from its middle: to the right, and behind it. */
export interface Inside {
  readonly x: number;
  readonly z: number;
}

/** Whoever is this far out from the bank stands on the pier. */
const ON_PIER = 0.4;
/** How high one jumps on the way over the side. */
const LEAP = 0.34;

/** Where on the quay one steps into a boat that lies there, for a place in it. */
export function stepTo({ lanes, berth }: RacePlace, side: RaceSide, { z }: Inside): Spot {
  const { quay } = lanes[side];
  return { x: quay.x, z: MathUtils.clamp(berth + z, quay.to + 0.45, quay.from - 0.1) };
}

/** The corners of the way to a spot on a quay, along the pier: nobody walks on water. */
export function wayAboard(place: RacePlace, from: Spot, to: Spot): Spot[] {
  const { pier } = place;
  const way: Spot[] = [];
  const afloat = from.x < pier.x + ON_PIER;
  if (!afloat) way.push(pier);
  // Already on the same quay: straight along it.
  const there = afloat && Math.abs(from.x - to.x) < 0.4;
  if (!there) {
    if (afloat && Math.abs(from.z - pier.z) > 0.7) way.push({ x: from.x, z: pier.z });
    way.push({ x: to.x, z: pier.z });
  }
  way.push(to);
  return way;
}

/** And back to a spot on the bank. */
export function wayAshore(place: RacePlace, from: Spot, to: Spot): Spot[] {
  const { pier } = place;
  if (from.x > pier.x + ON_PIER) return [to];
  const way: Spot[] = [];
  if (Math.abs(from.z - pier.z) > 0.7) way.push({ x: from.x, z: pier.z });
  return [...way, { x: pier.x + 1.2, z: pier.z }, to];
}

/** How far up somebody is on their way over the side, `share` of it, over the line between. */
export const leapAt = (share: number): number => Math.sin(Math.PI * share) * LEAP;
