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
  /** The way home; null once the player is there, and where they have none. */
  readonly home: CompassTarget | null;
  /** Where each friend is who plays along; empty for whoever plays alone. */
  readonly friends: readonly CompassFriend[];
}

export interface CompassTarget {
  /** The way from the player to it, as seen from above, in the world. */
  readonly bearing: number;
  /** How far it is, in meters. */
  readonly distance: number;
}

export interface CompassFriend extends CompassTarget {
  /** Their place in the room, which has a colour. */
  readonly seat: number;
}

/** Where a friend is, as the scene tells the compass. */
export interface FriendSpot {
  readonly seat: number;
  readonly x: number;
  readonly z: number;
}

export const NO_COMPASS: CompassView = { heading: 0, target: null, home: null, friends: [] };
