/** Engine-level tunables. Distances are meters, times are seconds, angles are degrees. */
export const GAME_CONFIG = {
  loading: {
    /**
     * Shortest time the loading screen is shown, in seconds. The loading bar fills over this time
     * at the fastest, so that it can be seen even when every file is already in the cache.
     */
    minDuration: 2,
    /**
     * How much faster than that the bar may move to catch up with work that finished while it
     * waited, e.g. for one slow file. It sweeps up to the new value instead of jumping there.
     */
    catchUpRate: 3,
    /** Time the full bar stays on screen before the game is entered, in seconds. */
    fullHold: 0.15,
    /** While something is being built it takes this long at a time, in milliseconds. */
    slice: 8,
    /**
     * The longest that the title waits for the shaders, and that what can wait until the title is
     * up waits for its turn, in milliseconds.
     */
    patience: { shaders: 4000, turn: 120 },
    /** How far the bar has got when all files are there, and when the scene is built. */
    shares: { files: 0.12, scene: 0.85 },
  },
  simulation: {
    fixedStep: 1 / 60,
    /** Upper bound on simulation steps per rendered frame; the rest of the backlog is dropped. */
    maxCatchUpSteps: 5,
    /** Longest frame delta accepted, so a stalled tab cannot fast-forward the world. */
    maxFrameDelta: 0.25,
  },
  rendering: {
    /** Blur radius of shadow edges, in shadow-map texels. */
    shadowSoftness: 2.5,
    /** Brightness after tone mapping; 1 is neutral. */
    exposure: 1.05,
  },
} as const;
