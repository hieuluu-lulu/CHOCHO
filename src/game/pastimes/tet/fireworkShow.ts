import { FIREWORK_HOURS } from '../../../data/tet';
import { createRandom } from '../../../utils/createRandom';
import type { Bounds } from '../../physics/CollisionWorld';

/** Pháo hoa: when each of them goes up, where to, and what it is. The same sky for everybody. */
export const FIREWORK = {
  /** So long one is on its way up, and so long its stars burn. */
  rise: 1.15,
  burn: 2.7,
  /** One after so many seconds, and in the last of them much faster. */
  every: 1.7,
  finale: 24,
  hurry: 0.55,
  low: 19,
  high: 33,
} as const;

export const FIREWORK_KINDS = ['peony', 'ring', 'willow'] as const;
export type FireworkKind = (typeof FIREWORK_KINDS)[number];

export interface Firework {
  /** Its number, from 0: whoever draws it can tell one from the other. */
  readonly index: number;
  /** When it goes up, in seconds since the first one. */
  readonly at: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly kind: FireworkKind;
  readonly seed: number;
}

/** What is shot into the sky over a piece of land in one night, in order. */
export function fireworkShow(sky: Bounds, seed: number): readonly Firework[] {
  const random = createRandom(seed);
  const length = FIREWORK_HOURS[1] - FIREWORK_HOURS[0] - FIREWORK.rise - FIREWORK.burn;
  const show: Firework[] = [];
  let at = 0;
  while (at < length) {
    const { low, high, every, hurry, finale } = FIREWORK;
    const share = random();
    show.push({
      ...{ index: show.length, at },
      x: sky.minX + random() * (sky.maxX - sky.minX),
      y: low + random() * (high - low),
      z: sky.minZ + random() * (sky.maxZ - sky.minZ),
      kind: share < 0.55 ? 'peony' : share < 0.75 ? 'ring' : 'willow',
      seed: Math.floor(random() * 1e6),
    });
    at += (length - at < finale ? hurry : every) * (0.75 + random() * 0.5);
  }
  return show;
}

/** The first and the last (not included) of those that are in the air so far into the show. */
export function inTheAir(
  show: readonly Firework[],
  time: number,
): readonly [from: number, to: number] {
  let from = 0;
  while (from < show.length && (show[from]?.at ?? 0) + FIREWORK.rise + FIREWORK.burn <= time)
    from += 1;
  let to = from;
  while (to < show.length && (show[to]?.at ?? Infinity) <= time) to += 1;
  return [from, to];
}
