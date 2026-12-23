/**
 * What the HUD's compass shows: the fourth contract between the game and the UI, apart from the
 * rest of the HUD because it changes while the camera turns. Angles are radians around Y, 0 for
 * north (negative Z) and positive to the left, like the camera's yaw. They come in steps of a few
 * degrees and distances in whole meters, so that there is only something to show a few times a
 * second.
 */
export interface CompassView {
  /** The way the camera looks. */
  readonly heading: number;
  /** Where the current mission leads; null when it leads nowhere in particular. */
  readonly target: CompassTarget | null;
}

export interface CompassTarget {
  /** The way from the player to it, as seen from above, in the world. */
  readonly bearing: number;
  /** How far it is, in meters. */
  readonly distance: number;
}

export const NO_COMPASS: CompassView = { heading: 0, target: null };
