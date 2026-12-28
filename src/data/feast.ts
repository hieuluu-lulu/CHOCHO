/**
 * Đám giỗ: the day a family remembers its grandfather, and everybody who comes by is a guest.
 * Lengths in meters, times in seconds.
 */

/** What is put into one's bowl, in this order: a guest does not get to choose. */
export const FEAST_DISHES = ['chicken', 'rolls', 'pork', 'soup', 'rice', 'salad'] as const;
/** And whatever else is eaten out of a bowl like that: tàu hũ, from the pots of whoever sells it. */
export const BOWL_DISHES = [...FEAST_DISHES, 'tofu'] as const;
export type FeastDish = (typeof FEAST_DISHES)[number];
export type BowlDish = (typeof BOWL_DISHES)[number];

/** Which meal it is: what it is called, how one sits down to it, what there is, and from how far. */
export interface MealKind {
  readonly id: 'feast' | 'meal' | 'tofu';
  readonly begins: 'feast' | 'dine' | 'buyTofu';
  readonly dishes: readonly BowlDish[];
  readonly reach: number;
}

/** A round table with a stool at every sixth of a turn, and how high things are. */
export const FEAST_TABLE = { radius: 0.8, height: 0.58, stools: 6, reach: 1.2, seat: 0.3 } as const;

/** Đồ cúng: what a guest brings for the altar of the family. */
export const GIFTS = ['sweets', 'fruit', 'flowers'] as const;
export type Gift = (typeof GIFTS)[number];

export const GIFT_CONFIG = {
  /** From here one can step up to a stall, and reach the altar. */
  stall: 1.9,
  altar: 1.5,
  /** It is raised to the brow, put down on the table, and three bows are made with empty hands. */
  raise: 1.5,
  place: 0.95,
  bows: 3,
  bow: 1.15,
  /** For so long the family has something to say about it. */
  thanks: 7,
  /** And so long whoever sold it. */
  sold: 4,
  /**
   * And for so long the seller tells whoever has no money where there is some to be earned; so long
   * the compass leads there, and back to a stall.
   */
  advice: 8,
  wish: 300,
} as const;

/**
 * The band out of the loudspeaker: `scripts/generate-feast-music.mjs` plays this many bars of four
 * beats at this many beats a minute, and whoever dances keeps to them.
 */
export const FEAST_MUSIC = { tempo: 126, bars: 16 } as const;
/** Beats a second. */
export const FEAST_BEAT = FEAST_MUSIC.tempo / 60;

export const FEAST_CONFIG = {
  /** So many mouthfuls empty a bowl; and nobody chews faster than this. */
  bites: 3,
  chew: 0.34,
  /** An empty bowl does not stay empty for long: they put more in, which takes this long. */
  refill: 0.9,
  serve: 0.55,
} as const;

/** Ăn giỗ, on the islet. */
export const FEAST: MealKind = { id: 'feast', begins: 'feast', dishes: FEAST_DISHES, reach: 1.9 };
