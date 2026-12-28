import { julianDay, lunarNewYear } from '../utils/lunarNewYear';

/**
 * Tết ở Xóm Quẹo: apricot blossom and red lanterns, lì xì from the old people, bánh chưng wrapped
 * together, a lion that dances along the road, and fireworks at night. Lengths in meters, times in
 * seconds. Hours are seconds since sunrise, as in `day.ts`.
 */

/** Whether it is Tết in the village by the calendar, all the time, or never. */
export const TET_MODES = ['auto', 'on', 'off'] as const;
export type TetMode = (typeof TET_MODES)[number];

/** So many days after mùng một the pole is taken down, and it is over. */
const LAST_DAY = 6;

/** Whether it is Tết, and which year is welcomed in. */
export interface TetSeason {
  readonly on: boolean;
  readonly year: number;
}

/** Whether it is Tết on a day of the player's own calendar. */
export function tetOn(date: Date, mode: TetMode): TetSeason {
  const today = julianDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
  let year = date.getFullYear();
  // Once it is over people look forward to the next one.
  if (today > lunarNewYear(year).first + LAST_DAY) year += 1;
  const { first, kitchen } = lunarNewYear(year);
  const inSeason = today >= kitchen && today <= first + LAST_DAY;
  return { on: mode === 'on' || (mode === 'auto' && inSeason), year };
}

export const TET_CONFIG = {
  /** Lì xì: from this close one can wish an old person a good year. */
  wish: {
    reach: 1.9,
    /** With folded arms, and a bow; then something red comes out of a pocket. */
    bow: 1.7,
    /** What is in an envelope, in đồng: by turns, and never the same twice in a row. */
    notes: [5_000, 10_000, 5_000, 10_000, 20_000, 5_000],
    /** For so long they have something to wish in return. */
    told: 6,
  },
  /** Gói bánh chưng: from this close one can sit down on the mat. */
  cake: {
    reach: 1.9,
    /** Each thing that is laid into the leaves takes so long. */
    step: 0.75,
    /** The finished cake goes over into the pot. */
    toss: 1,
    told: 5,
  },
  /**
   * Múa lân: how fast the troupe goes along the road, how far from its middle, and how long it
   * stops to dance.
   */
  lion: {
    pace: 1.15,
    lane: 0.85,
    dance: 26,
    /** From this close, while it dances, one can hold out an envelope to it; it comes so near. */
    reach: 3.4,
    near: 1.8,
    /** What one puts into the envelope. */
    price: 2_000,
    /** It snaps for it, and bows three times. */
    snap: 1.5,
    bows: 2.7,
    rest: 1.4,
  },
} as const;

export type TroupeRole = 'dia' | 'drum' | 'cymbals' | 'kid';

/**
 * Who goes along with the lion: how far behind it on the way, how far to its left; and where they
 * stand while it dances, ahead of it and to its left.
 */
export const TROUPE = [
  { role: 'dia', seed: 5101, behind: -2.3, aside: 0.3, ring: [2.5, 0] },
  { role: 'drum', seed: 5104, behind: 3.4, aside: 0.55, ring: [-2.9, 0.8] },
  { role: 'cymbals', seed: 5109, behind: 3.7, aside: -0.65, ring: [-2.9, -0.7] },
  { role: 'kid', seed: 5112, behind: 5.1, aside: 0.7, ring: [-1.2, 2.4] },
  { role: 'kid', seed: 5115, behind: 5.5, aside: -0.4, ring: [0.9, 2.5] },
  { role: 'kid', seed: 5118, behind: 6.4, aside: 0.25, ring: [0.4, -2.3] },
] as const satisfies readonly {
  readonly role: TroupeRole;
  readonly seed: number;
  readonly behind: number;
  readonly aside: number;
  readonly ring: readonly [ahead: number, aside: number];
}[];

/** Who has something to do for Tết: they are told by their seeds. */
export const TET_FOLK = {
  stoker: [5203],
  wrappers: [5206, 5212],
  sellers: [5217, 5221],
} as const;

/** When the troupe is out, and when the sky is full of fireworks. */
export const LION_HOURS = [30, 742] as const;
export const FIREWORK_HOURS = [782, 905] as const;
/** Nobody goes home in the evening, or to bed, before the last of them has gone out. */
export const TET_WAKE = [500, 915] as const;

/** What is laid into the leaves, one after the other, until it is a cake. */
export const CAKE_STEPS = [
  ...(['leaves', 'rice', 'beans', 'pork', 'cover', 'fold', 'tie'] as const),
] as const;
export type CakeStep = (typeof CAKE_STEPS)[number];

/** How many wishes an old person knows; the UI has the words. */
export const WISHES = 6;
