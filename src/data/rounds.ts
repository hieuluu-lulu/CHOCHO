import type { SpeakerId } from './story';

/** From when to when, in seconds since sunrise: see `day.ts`. */
type Hours = readonly [from: number, to: number];

/** When somebody of the village is at home, and how fast they walk there and back. */
export interface Round {
  /** In the middle of the day, unless they have something to tell. */
  readonly lunch?: Hours;
  /** In the evening they set off, and are out again so late, when the cocks crow. */
  readonly evening: Hours;
  /** On the evening of a fair: when they go home for dinner, set out for it, and go home again. */
  readonly fair?: readonly [home: number, out: number, back: number];
  /** In meters per second. */
  readonly pace: number;
}

const DAWN = 1020;

/**
 * Nobody stands in the same place all day. The children are called home for lunch, and in the
 * evening everybody shuts up shop, those with the longest way first, and walks home before the
 * night. Whoever is left out here is at home already.
 */
export const ROUNDS: Readonly<Partial<Record<SpeakerId, Round>>> = {
  father: { evening: [598, DAWN], pace: 1.3 },
  ti: { lunch: [226, 322], evening: [632, DAWN], fair: [596, 655, 914], pace: 1.55 },
  na: { lunch: [234, 330], evening: [644, DAWN], fair: [602, 652, 909], pace: 1.45 },
  'chu-bay': { evening: [658, DAWN], pace: 1.35 },
  'ba-sau': { evening: [676, DAWN], pace: 1.05 },
  'co-hanh': { evening: [688, DAWN], pace: 1.25 },
  'ong-lai': { evening: [722, DAWN], pace: 1.1 },
  'bac-tu': { evening: [732, DAWN], pace: 1.15 },
};

const isIn = ([from, to]: Hours, time: number): boolean => time >= from && time < to;

/** Whether it is time for somebody to be at home; `free` whether nothing keeps them out at noon. */
export function isHomeTime({ lunch, evening }: Round, time: number, free: boolean): boolean {
  return isIn(evening, time) || (free && lunch !== undefined && isIn(lunch, time));
}

/**
 * Where somebody ought to be on the evening of a fair, `time` being how late it is for that; null
 * for whoever stays at home as always, and as long as nothing of it has begun.
 */
export function outingAt({ fair }: Round, time: number | null): 'house' | 'fair' | null {
  if (!fair || time === null || time < fair[0]) return null;
  return time >= fair[1] && time < fair[2] ? 'fair' : 'house';
}

/** For how long they have been on their way home by now, if they set off on time. */
export function sinceSettingOff({ lunch, evening }: Round, time: number): number {
  const since = lunch && time < lunch[1] ? time - lunch[0] : time - evening[0];
  return Math.max(since, 0);
}
