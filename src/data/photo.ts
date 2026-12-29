import type { EmoteId } from './emotes';

/** Chụp hình chung: the old camera on its tripod. Lengths in meters, times in seconds. */
export const PHOTO_CONFIG = {
  /** So high over the ground the lens is: before the chest of a child, who are most of them. */
  lens: 1.12,
  /** The picture, in pixels. */
  picture: { width: 1600, height: 1067 },
  stand: {
    /** From the camera to whoever stands before it: so far if there is room, and no nearer. */
    distances: [3.3, 2.8, 2.3, 1.9],
    /** From this close one sets it up. */
    reach: 0.74,
    /** Room for its three legs, and for whoever stands before it. */
    room: 0.36,
    /** A camera may stand so much higher or lower than those it looks at. */
    slope: 0.55,
    /** Nothing is to fill the picture from nearer to the lens than this. */
    clear: 1.9,
  },
  /** For so long it is set up, with both hands, and folded up again. */
  setUp: 2.1,
  fold: 0.8,
  /** Whoever cannot get to where they want to be for so long stays where they are. */
  patience: 2.4,
  aim: {
    /** It turns and tilts so far to either side of where it was put, and how fast by the keys. */
    yaw: 0.9,
    pitch: 0.36,
    rate: 0.7,
    /** A drag turns it by this share of what it turns the other camera. */
    drag: 0.45,
  },
  /** How much is on the picture from top to bottom, in radians, from step to step. */
  views: [1.08, 0.9, 0.74, 0.58, 0.44],
  view: 1,
  /** Whoever goes farther away than this leaves the camera, which is put away. */
  leash: 11,
  /** As far as somebody can be recognised in a picture, and as far as they hear of it. */
  seen: 13,
  heard: 22,
  /** So long everybody laughs once it is taken. */
  laugh: 1.7,
  /** How long it takes until the player sees what the lens sees, and back again. */
  look: 0.55,
  /** So often the others are told where the camera looks while it turns, and in any case. */
  tell: { turning: 0.2, always: 2 },
  /** A line that says why there is no picture now is read for so long. */
  refusal: 3.2,
} as const;

/** How many of the last postcards are kept for the journal. */
export const ALBUM_SIZE = 6;

/**
 * What whoever does nothing by themselves does for a picture, one after the other: with the face
 * to the lens and eyes open. Each begins so long before the flash that it is at its best then.
 */
export const PHOTO_POSES: readonly { readonly pose: EmoteId; readonly lead: number }[] = [
  { pose: 'peace', lead: 1.9 },
  { pose: 'cheer', lead: 0.85 },
  { pose: 'peace', lead: 1.6 },
  { pose: 'plane', lead: 1.25 },
];

/** After dark the flash lights whoever stands before it, up to so many times as bright. */
export const PHOTO_FLASH = { gain: 1.5, full: 3.4, reach: 11 } as const;

/** Why there is no picture to be taken now. */
export const PHOTO_REFUSALS = [
  'chase',
  'riding',
  'afloat',
  'game',
  'asleep',
  'busy',
  'storm',
  'cramped',
] as const;
export type PhotoRefusal = (typeof PHOTO_REFUSALS)[number];
