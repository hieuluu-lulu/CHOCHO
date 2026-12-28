/**
 * Quét lá đa: a second broom leans on the banyan of the pagoda, for whoever lends the novice a
 * hand. Lengths in meters, times in seconds, speeds in meters per second.
 */
export const SWEEPING_CONFIG = {
  /** It can be taken, or leaned back against the trunk, from this close. */
  reach: 1.7,
  /** So fast one goes behind a broom, and with "run": the leaves do not fly up from under the feet. */
  pace: { walk: 1.15, run: 1.5 },
  /** So many leaves on the heap and the court is swept. */
  leaves: 40,
  /** A child's broom takes along what is this close to its tips. */
  radius: 0.62,
  /** This far from the heap nobody takes it. */
  strays: 24,
  /** How it went is told for so long, and what the novice says about it. */
  told: 4.5,
  thanks: 5,
  /** The novice has seen it from this far off. */
  novice: 22,
} as const;
