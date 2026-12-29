/**
 * What happens by chance on an ordinary day. Lengths in meters, times in seconds, speeds in meters
 * per second. Which of them comes, and when, is up to chance with a seed.
 */
export const CHANCES = ['hat', 'oranges', 'tofu', 'shower'] as const;
export type ChanceId = (typeof CHANCES)[number];

export const CHANCE_CONFIG = {
  /** The first one of a visit, and each one after the last is over. */
  first: { least: 45, spread: 45 },
  next: { least: 80, spread: 90 },
  /** If there is no place for any of them, it is looked for again so much later. */
  again: 6,
} as const;

/** Somebody has lost something, and is glad of it back. */
export const FAVOUR_CONFIG = {
  /** They are somewhere near, but not right beside the player. */
  person: { least: 5, most: 26 },
  /** Nothing happens before the player is this near, and nothing at all if they never are. */
  notices: 13,
  waits: 50,
  /** From here it can be picked up, and given back to them. */
  pick: 1.35,
  give: 2.6,
  /** One stands so far from them for it. */
  apart: 1.05,
  /** So long it lies about before they see to it themselves, and so long one can keep it. */
  lies: 80,
  keeps: 150,
  /** How it went is told for so long, and what they call out lasts as long. */
  told: 4.5,
  calls: 4.6,
  /** They throw up their hands every so often. */
  wails: 5.5,
  /** What is left of it goes once the player is this far off. */
  leaves: 34,
} as const;

/** Nón lá: off it goes on the wind, in hops that get shorter. */
export const HAT_CONFIG = {
  hops: [
    { far: 3.4, high: 1.15, lasts: 0.95 },
    { far: 2.7, high: 0.75, lasts: 0.72 },
    { far: 2, high: 0.45, lasts: 0.55 },
    { far: 1.3, high: 0.22, lasts: 0.42 },
    { far: 0.7, high: 0.08, lasts: 0.3 },
  ],
  /** So far there has to be room for it. */
  room: { least: 5.5, step: 0.6, radius: 0.36 },
  /** Whoever stoops for it from this close sees it hop on, so many times, and so far. */
  teases: { near: 2.3, times: 2, far: 2.6, high: 0.6, lasts: 0.7 },
  spin: 7,
} as const;

/** Cam: out of the basket, and all over the lane. */
export const ORANGE_CONFIG = {
  count: 7,
  radius: 0.075,
  /** How fast they set off, how that wears off, and how far apart they come to lie. */
  speed: { least: 1.5, spread: 1.9 },
  drag: 1.15,
  stops: 0.12,
  apart: 0.32,
  /** The next one leaves the basket so much later. */
  after: 0.09,
} as const;

/** Tàu hũ: a shoulder pole with two pots, and a little stool. */
export const TOFU_CONFIG = {
  price: 5000,
  walk: 1.25,
  /** She stops this far from the player, and there has to be so much room for it all. */
  stops: { least: 3.4, most: 6 },
  room: 1.25,
  /** She comes from as far as this, and never from where one sees her appear. */
  from: { least: 16, most: 42 },
  /** Down with the pole takes so long; then she stays, and longer while somebody eats. */
  setsDown: 0.7,
  stays: 55,
  /** She calls so often, on her way and while she waits. */
  calls: 9,
  said: 4.6,
  /** The stool stands so far from her pots, and one can sit down on it from here. */
  reach: 2.1,
  lets: 0.95,
  /** She is gone once she is so far off and nobody looks. */
  gone: 30,
} as const;

/** Mưa bóng mây: a shower with the sun out, and a rainbow after it. */
export const SHOWER_CONFIG = {
  lasts: 24,
  fades: 3,
  rainbow: { from: 17, lasts: 46, fades: 5 },
  /** One hears it so often. */
  hisses: 1.15,
} as const;
