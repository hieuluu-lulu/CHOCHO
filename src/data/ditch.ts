/**
 * Falling into a ditch: té xuống mương. Lengths in meters, times in seconds, speeds in meters per
 * second. Nobody is ever hurt: it is water, mud and a red face.
 */

/** How they go down: on their behind, on their belly, or whirling half round and backwards. */
export const TUMBLES = ['behind', 'belly', 'spin'] as const;
/** And over a handlebar: a somersault onto the behind, or a dive with the arms stretched out. */
export const FLINGS = ['somersault', 'dive'] as const;
export type TumbleStyle = (typeof TUMBLES)[number] | (typeof FLINGS)[number];

/**
 * What they go through, one after the other. `teeter`: at the edge, arms whirling. `drop`: down
 * into it; `fling`: the same from the saddle, through the air. `under`: for a blink. `sit`: up
 * again, water spat out, the head shaken. Then they `climb` out, or are `hauled` out by somebody,
 * and stand there and `drip`.
 */
export const TUMBLE_PHASES = [
  ...(['teeter', 'drop', 'fling', 'under'] as const),
  ...(['sit', 'climb', 'hauled', 'drip'] as const),
] as const;
export type TumblePhase = (typeof TUMBLE_PHASES)[number];

export const TUMBLE_TIMES: Readonly<Record<TumblePhase, number>> = {
  teeter: 0.46,
  drop: 0.34,
  fling: 0.68,
  under: 0.3,
  sit: 1.5,
  climb: 1.05,
  hauled: 1,
  drip: 1.5,
};

export const DITCH_CONFIG = {
  /**
   * Whoever comes to the edge at a walk keeps their feet, and wades. At a run they fall: faster
   * than this all in all, so much of it towards the water, seen so many seconds ahead.
   */
  trip: { speed: 4.2, inward: 2.5, ahead: 0.09 },
  /** The front wheel of a bicycle is this far ahead, and falls in sooner. */
  ride: { speed: 2.6, inward: 1.3, reach: 0.62 },
  /** Whoever lands from a jump lower than this below the land has landed in it. */
  landed: 0.12,
  /** A jump that is asked for this soon after the feet have begun to slip still counts. */
  hop: 0.16,
  /** Nobody falls in again before so long has passed since they got out. */
  rest: 5,
  /** With somebody close by to pull them out they stay in the water for so long, at most. */
  wait: 5,
  /** They stand there and drip for at least so long before moving on ends it. */
  collect: 0.35,
  /** The bicycle stays behind on dry ground: so far outside of what was dug. */
  bicycle: { out: 0.62, down: 0.55 },
} as const;

/**
 * How wet somebody is, step by step: dry, damp, wet, muddy, and muddy with green stuff on their
 * hat. They fall in at the last one, and come down by one after so many seconds each.
 */
export const SOAK = { dry: 0, damp: 1, wet: 2, muddy: 3, green: 4 } as const;
export type SoakLevel = (typeof SOAK)[keyof typeof SOAK];
export const SOAK_TIMES: Readonly<Record<Exclude<SoakLevel, 0>, number>> = {
  4: 13,
  3: 30,
  2: 16,
  1: 12,
};

/**
 * Pulling somebody out. From so close one gets hold of their hands: that takes a moment, and in the
 * end both laugh. One time in so many whoever pulls is pulled in instead. A friend has to hear of it
 * first, in their own window: for that they are given so many seconds.
 */
export const HAUL_CONFIG = {
  reach: 2.4,
  grasps: 0.45,
  laughs: 0.8,
  slips: 0.2,
  strains: 1.6,
} as const;

/**
 * A child of the village balances along a bank, and slips: so fast they go, and so long they sit
 * there before they climb out by themselves. From so close they hold out a hand to the player.
 */
export const SLIP_CONFIG = {
  walk: 1.75,
  patience: 24,
  begs: 6.5,
  /** Gone once they are so far off and nobody looks. */
  gone: 16,
  calls: 4.4,
} as const;

/**
 * Whoever is near and sees it. So far off they turn round and laugh, for so long, and one of them
 * calls out, so long after the splash; a grown-up who has not far to go comes to the edge, and
 * gives up after a while. A friend this near is waited for.
 */
export const ONLOOKERS = {
  reach: 15,
  laugh: { least: 2.6, spread: 1.6 },
  calls: { after: 0.75, lasts: 3.4 },
  help: { far: 5.5, patience: 4 },
  friend: 11,
  /** What goes up into the air at a splash, sees somebody like that coming, for so long. */
  racket: { speed: 6.5, lasts: 0.3 },
  /** Dogs look at it, their head to one side, for so long. */
  odd: 4.5,
  /** Mother has something to say to whoever comes home like that, from so close. */
  mother: 4.6,
} as const;
