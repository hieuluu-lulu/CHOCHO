/**
 * Who comes to the fair besides those who play bài chòi and make lanterns: two who sell something
 * at the stalls, and others who stand about and look. Times in seconds, lengths in meters.
 */

/** Somebody who looks on, in the order of the places there are for them. */
export interface FairGuest {
  /** Fixes what they look like. */
  readonly seed: number;
  readonly old?: boolean;
  /** They have a child with them, which looks like this. */
  readonly child?: number;
}

export const FAIR_GUESTS: readonly FairGuest[] = [
  { seed: 319, child: 341 },
  { seed: 312, old: true },
  { seed: 339 },
  { seed: 355 },
  { seed: 323 },
  { seed: 330, child: 346 },
];

/** What is bought at the stalls: a pinwheel for a child, or a rice cracker straight off the coals. */
export type FairTreat = 'pinwheel' | 'cracker';

/** Those at the stalls, in the order of their places, and what they sell. */
export const FAIR_SELLERS = [
  { seed: 308, sells: 'pinwheel' },
  { seed: 316, sells: 'cracker' },
] as const satisfies readonly { readonly seed: number; readonly sells: FairTreat }[];

export const FAIR_FOLK = {
  /** A child walks beside whoever has brought it, or behind them where it is narrow or by a door. */
  child: {
    beside: 0.72,
    behind: 0.62,
    door: 3.4,
    pace: 2.4,
    before: 0.5,
    aside: 0.16,
    looks: 0.25,
  },
  /** A lantern is put down, or picked up, in so long; and it stands so far ahead, to the left. */
  lantern: { stoops: 1.1, ahead: 0.36, aside: 0.32 },
  /** They do something else after so long, and applaud for so long. */
  acts: { least: 3.2, spread: 4.2, applause: 3 },
  /** Every so often one of them buys something; the first after a while, and the last in time. */
  errand: { first: 14, every: 34, last: 30, pace: 1.15, minds: 0.5 },
  /** At a stall, from the beginning: what one does there, and until when. */
  trade: { asks: 1.5, picks: 2.7, hands: 3.7, pays: 5, thanks: 5.8 },
  /** Whoever buys stands so far before whoever sells: the nearest of these at which there is room. */
  counter: { near: [1.05, 1.2, 1.35, 1.5, 1.7], aside: [0, 0.3, -0.3, 0.6, -0.6] },
  /** A child gets what was bought for it in so long. */
  gives: 1.6,
  /** Until a cracker is eaten, a bite after the other. */
  eats: 48,
} as const;
