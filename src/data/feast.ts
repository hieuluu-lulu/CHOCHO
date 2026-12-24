/**
 * Đám giỗ: the day a family remembers its grandfather, and everybody who comes by is a guest.
 * Lengths in meters, times in seconds.
 */

/** What is put into one's bowl, in this order: a guest does not get to choose. */
export const FEAST_DISHES = ['chicken', 'rolls', 'pork', 'soup', 'rice', 'salad'] as const;
export type FeastDish = (typeof FEAST_DISHES)[number];

/** A round table with a stool at every sixth of a turn, and how high things are. */
export const FEAST_TABLE = { radius: 0.8, height: 0.58, stools: 6, reach: 1.2, seat: 0.3 } as const;

export const FEAST_CONFIG = {
  reach: 1.9,
  /** So many mouthfuls empty a bowl; and nobody chews faster than this. */
  bites: 3,
  chew: 0.34,
  /** An empty bowl does not stay empty for long: they put more in, which takes this long. */
  refill: 0.9,
  serve: 0.55,
} as const;
