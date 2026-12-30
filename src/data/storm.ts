import { NO_STORM_AFTER } from './fair';

/**
 * Mưa giông: clouds roll in with a wind and far thunder, it pours, lightning strikes, everybody
 * runs for a roof; then it clears, and there is a rainbow. Times in seconds from its beginning,
 * lengths in meters, speeds in meters per second.
 */
export const STORM_CONFIG = {
  /** The sky darkens in so long, and is as dark as it gets until it clears. */
  clouds: { gather: 10, clears: 67, clear: 11 },
  /** The first drops, how long until it pours, and how it stops. */
  rain: { from: 13, pours: 5, until: 68, fades: 6 },
  rainbow: { from: 71, lasts: 38, fades: 5 },
  /**
   * At the first clap everybody looks up, and then they run: most of them are under a roof before
   * the first drop falls. They come out again after the last one.
   */
  people: { runs: 4, out: 74.5 },
  over: 109,
  /**
   * It comes only between these hours, in seconds since sunrise: never so late that somebody would
   * be on their way home already, or to a fair.
   */
  hours: [18, NO_STORM_AFTER],
  /** The first flash, far off; and from one to the next. */
  lightning: {
    first: 3.2 as number,
    gap: { least: 4.6, spread: 4.8 },
    last: 64,
    /** How far away it strikes; the storm is right overhead halfway through. */
    away: { near: 170, far: 2600 },
    overhead: 38,
  },
  /** Thunder takes this long for a meter, but nobody waits for it longer than so. */
  thunder: { perMeter: 1 / 340, longest: 5.5 },
  /** Nearer than these it is a crack overhead, or a clap; and everybody jumps at the first. */
  claps: { near: 520, mid: 1350 },
} as const;

/** How a flash looks: two pulses at the very most, so that it never flickers. */
export const FLASH = {
  /** Of each pulse: when it begins, how bright it is, and how fast it fades. */
  pulses: [
    { at: 0, bright: 1, fades: 0.16 },
    { at: 0.24, bright: 0.62, fades: 0.34 },
  ],
  lasts: 1.4,
  /** For whoever wants calm pictures only so much of it. */
  calm: 0.25,
} as const;

/** How people run from the rain, and what they do until it is over. */
export const SHELTER_CONFIG = {
  /** They look up first, and are off at a time of their own within so many seconds. */
  notices: { least: 0.3, spread: 1.9 },
  run: { least: 3.7, spread: 0.8, child: 4, slow: 2.8 },
  /** Whom the rain catches farther than this from a roof, that one puts an umbrella up. */
  umbrella: 4,
  /** Afterwards they wait a little, look at the sky, and walk back. */
  waits: { least: 0.6, spread: 9 },
  back: { least: 1.25, spread: 0.45 },
  /** Farther off than this nobody sees them run: they are gone, and are back again. */
  unseen: 46,
  /** Under a roof they stand no closer to each other than this, and so far in from its edge. */
  apart: 0.85,
  inside: 0.6,
  /** Whose way to a roof is looked for in one step. */
  plans: 2,
} as const;
