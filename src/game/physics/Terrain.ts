/** The lie of the bare land, under everything that stands on it. */
export interface Terrain {
  /** Height of the ground at a spot; below 0 where one sinks in. */
  heightAt(x: number, z: number): number;
}

/** What the world is where nobody says otherwise: a plane at y = 0. */
export const FLAT_TERRAIN: Terrain = { heightAt: () => 0 };

/** Whoever stands lower than this is up to the ankles in mud or water, and gets on slowly. */
export const MIRE_DEPTH = -0.05;
