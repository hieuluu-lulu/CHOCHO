/**
 * Rules of the chase games, of the runs against the clock and of what the player can interact
 * with: meters, seconds, points.
 */
export const ENCOUNTER_CONFIG = {
  /**
   * A dog can be teased from this close, if it can see the player. That is further than the
   * distance at which it reacts by itself: teasing from afar buys a head start.
   */
  teaseRange: 6,
  /** Score for getting away from a dog that chases, and for each second of the chase before it. */
  escapeScore: 100,
  escapeBonus: 5,
  /** Score for passing all of a dog's route markers, and for each second left on the clock. */
  pursuitScore: 150,
  pursuitBonus: 5,
  /** Score for a run against the clock, and for each second left on it. */
  runScore: 100,
  runBonus: 5,
  /** A run is started from this close to its post. */
  runStartRange: 1.5,
  /** Where the bell is what counts, ringing it this close to a marker collects it. */
  bellRadius: 6,
  /** On a run that is ridden without the bell, riding past a marker this closely collects it. */
  rideRadius: 3,
  /** A dog whose route was won runs as it likes for this long before it offers the route again. */
  routeRest: 60,
  /** After any encounter a dog cannot be teased for this long. */
  teaseCooldown: 10,
  /** How long the outcome of an encounter stays on screen. */
  resultDuration: 4.5,
  /** Passing a route marker this closely collects it. */
  markerRadius: 2,
  /** Seconds a player caught by a dog flails on the spot, unable to walk on. */
  stumbleDuration: 0.9,
  /** A notice closes by itself after this long, or when its reader walks this far away. */
  noticeDuration: 12,
  noticeRange: 4,
} as const;

export type EncounterConfig = typeof ENCOUNTER_CONFIG;
