import type { Gift } from './feast';
import type { CatchId } from './pastimes';

/**
 * Money, and what a child in the village can do to earn some. Amounts are in đồng, lengths in
 * meters, times in seconds. An afternoon's odd job pays for a basket: nobody has to toil.
 */

/** What a gift for the altar costs at the stalls. */
export const GIFT_PRICES = {
  flowers: 30_000,
  sweets: 45_000,
  fruit: 60_000,
} as const satisfies Record<Gift, number>;
export const CHEAPEST_GIFT = Math.min(...Object.values(GIFT_PRICES));

/**
 * How one thing goes from hand to hand, in seconds: it is brought up, held out, let go of, and put
 * away by whoever has got it now. Whoever pays or weighs takes their time over it first.
 */
export const EXCHANGE_CONFIG = {
  lift: 0.24,
  reach: 0.24,
  pass: 0.16,
  draw: 0.22,
  stow: 0.2,
  /** Counting money, and weighing or looking through something first. */
  count: 0.6,
  weigh: 1.1,
  /** Whoever stands in the open is met at arm's length; what they have at their feet is in reach. */
  apart: 0.92,
  /** One keeps so far away from one's own bicycle, and goes that much to the side for it. */
  clear: 0.75,
  aside: 0.8,
  /** Whoever trades at a spot stands no farther from it than this, and looks at it. */
  near: 2.7,
  facing: 1.25,
} as const;

/** What may be kept of a catch: somebody else's sandal is not for sale. */
export type FishId = Exclude<CatchId, 'sandal'>;

/** What a fish seller at the market pays for each. */
export const FISH_PRICES = {
  ro: 8_000,
  tre: 12_000,
  chep: 15_000,
  loc: 20_000,
  tom: 25_000,
} as const satisfies Record<FishId, number>;
export const FISH_IDS = Object.keys(FISH_PRICES) as readonly FishId[];

/** So many fish go into the creel. */
export const CREEL_ROOM = 8;

export const FISH_TRADE_CONFIG = {
  /** From here one can hold out the creel to whoever buys. */
  reach: 1.9,
  /** For so long they have something to say about it. */
  thanks: 5,
} as const;

/**
 * Every job there is, as the UI names them; `garden` is what was grown at home and sold, `stock`
 * animals that were raised there, and `lixi`
 * no job at all: a red envelope from somebody old, at Tết.
 */
export const WORK_IDS = ['fish', 'planting', 'tea', 'delivery', 'garden', 'stock', 'lixi'] as const;
export type WorkId = (typeof WORK_IDS)[number];

export const PLANTING_WAGE = {
  /** For a whole plot. Whoever it belongs to pays from this close. */
  pay: 35_000,
  reach: 2.1,
  /** So long the compass leads to them; what is owed is still owed after that. */
  due: 150,
  thanks: 5,
  /** Once whoever planted it is this far away, there is another plot to be done. */
  away: 34,
} as const;

export const TEA_PICKING_CONFIG = {
  /** A basket is full after so many handfuls, and the stand pays so much for each. */
  handfuls: 14,
  pay: 3_000,
  /** The stand is this near. Whoever goes this far away from it has handed in their basket. */
  reach: 1.9,
  leave: 150,
  /** A hedge is within arm's length so far off, straight ahead or turned a little, in radians. */
  arms: [0.72, 1.08],
  turns: [0, 0.5, -0.5, 1.05, -1.05],
  /** One handful leaves so much of the hedge bare, for so long. */
  patch: 0.7,
  regrow: 150,
  /** Both hands are at it for so long. */
  rest: 0.42,
  thanks: 5,
} as const;

export const DELIVERY_CONFIG = {
  /** From here one can take a parcel, or hand it over. */
  reach: 2.1,
  /** What it pays: so much to start with, and so much more a meter as the crow flies. */
  pay: { least: 10_000, perMeter: 90, step: 1_000 },
  /** So much of it on top for whoever is there in time, with the parcel in one piece. */
  tip: 0.5,
  /** The time there is for that: so much to set out, and so much a meter as the crow flies. */
  time: { start: 14, perMeter: 0.29 },
  /** For so long it is said that the time is up, or that something has happened to the box. */
  notice: 4,
  thanks: 5,
} as const;
