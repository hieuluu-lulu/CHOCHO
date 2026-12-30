/**
 * What there is to find in and around the hamlet. The ids are written into saves: never rename
 * one, and only ever add to the end. Where each lies is area data (`neighborhoodFinds.ts`), what it
 * is called is in the UI strings.
 */
export const KEEPSAKE_IDS = [
  'honeycomb-sandal',
  'spinning-top',
  'marbles',
  'clay-pig',
  'pinwheel',
  'star-lantern',
  'kite',
  'dough-rooster',
  'paper-drum',
  'bamboo-dragonfly',
  'paper-mask',
  'tin-boat',
  'bamboo-flute',
  'shuttlecock',
  'paper-boat',
  'festival-ball',
] as const;
export type KeepsakeId = (typeof KEEPSAKE_IDS)[number];

/** Named places, discovered by walking into them. */
export const PLACE_IDS = [
  'village-gate',
  'tea-stall',
  'shop',
  'banyan',
  'lotus-pond',
  'big-house',
  'kitchen-garden',
  'areca-grove',
  'market',
  'communal-house',
  'football-field',
  'river-landing',
  'bike-repair',
  'village-hall',
  'school',
  'brick-kiln',
  'lonely-banyan',
  'bamboo-bridge',
  'pasture',
  'dong-hamlet',
  'tea-hill',
  'lotus-lake',
  'pagoda',
  'river-islet',
  'beach',
  'salt-fields',
  'lighthouse',
  'egret-garden',
  'fair-ground',
  'dog-yard',
] as const;
export type PlaceId = (typeof PLACE_IDS)[number];

/** Runs against the clock, along markers and without a dog: one on foot, two on the bicycle. */
export const RUN_IDS = ['shortcut-run', 'bell-ride', 'village-loop'] as const;
export type RunId = (typeof RUN_IDS)[number];

/** Challenges that keep a best score: by the id of the dog they are played with, and the runs. */
export const CHALLENGE_IDS = ['vang', 'muc', 'u', 'bong', 'lu', 'dom', 'mit', ...RUN_IDS] as const;
export type ChallengeId = (typeof CHALLENGE_IDS)[number];

export const EXPLORATION_CONFIG = {
  /** Points for each find. A find counts once per save. */
  keepsakeScore: 20,
  placeScore: 10,
  /** A keepsake is picked up from this close, and from at most this far above or below. */
  pickupRadius: 0.95,
  pickupHeight: 1.1,
  /** How long a piece of news about progress stays on screen. */
  newsDuration: 2.8,
} as const;
