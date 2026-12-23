/**
 * Throwing sandals: meters, seconds. A sandal is thrown to land beside a dog, never at it: it
 * stays `clearance` away from every dog for as long as it is in the air.
 */
export const SANDAL_CONFIG = {
  count: 2,
  cooldown: 0.35,
  /** A dog this close that sees the thrower is aimed for. */
  aimRange: 10,
  /** The sandal comes down this far short of the dog, and never closer than this to the thrower. */
  shortfall: 1.3,
  minThrow: 0.9,
  /** With no dog to aim for it flies this far. */
  freeRange: 6.5,
  /** Landing this close sets off a dog that is at peace. */
  provokeRadius: 2.8,
  /** A dog that gives chase from this close is aimed for wherever it is, and lured aside this far. */
  lureRange: 14,
  lureOffset: 2.6,
  /** Landing this close makes a dog that gives chase stop and sniff. */
  lureRadius: 6,
  clearance: 0.7,
  airSpeed: 11,
  flightTime: [0.35, 0.85],
  gravity: 16,
  releaseHeight: 0.95,
  /** Turns per second in the air. */
  spin: 2.5,
  pickupRadius: 0.95,
  /** Lies for at least this long before it can be picked up, so that the throw is seen. */
  settleTime: 0.4,
  /** Whoever does not come for it gets it back after this long: it may lie in the pond. */
  returnTime: 14,
} as const;

export type SandalConfig = typeof SANDAL_CONFIG;
