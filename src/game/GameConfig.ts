/** Engine-level tunables. Distances are meters, times are seconds, angles are degrees. */
export const GAME_CONFIG = {
  loading: {
    /**
     * Shortest time the loading screen is shown, in seconds. The loading bar fills over this time
     * at the fastest, so that it can be seen even when every file is already in the cache.
     */
    minDuration: 2,
  },
  simulation: {
    fixedStep: 1 / 60,
    /** Upper bound on simulation steps per rendered frame; the rest of the backlog is dropped. */
    maxCatchUpSteps: 5,
    /** Longest frame delta accepted, so a stalled tab cannot fast-forward the world. */
    maxFrameDelta: 0.25,
  },
  rendering: {
    maxPixelRatio: 2,
    shadowMapSize: 2048,
    /** Blur radius of shadow edges, in shadow-map texels. */
    shadowSoftness: 2.5,
    /** Brightness after tone mapping; 1 is neutral. */
    exposure: 1.05,
  },
} as const;
