import type { PhotoRefusal } from '../../data/photo';
import type { DayPart } from '../../data/day';
import type { PlaceId } from '../../data/collectibles';
import type { ShootPhase } from './PhotoShoot';

/**
 * What the HUD shows of chụp hình chung: the player's own camera, that of a friend nearby, or why
 * there is no picture to be taken now. A new object for every change, and only then.
 */
export type PhotoView =
  | {
      readonly kind: 'mine';
      readonly phase: ShootPhase;
      /** Whole seconds until it goes off; null while it does not. */
      readonly count: number | null;
      /** At which step of how many the lens is, the widest being 0. */
      readonly zoom: number;
      readonly zooms: number;
      /** How many people are on the picture as it is now. */
      readonly heads: number;
    }
  | {
      readonly kind: 'friend';
      readonly by: string;
      readonly count: number | null;
      /** Whether the player would be on it. */
      readonly framed: boolean;
    }
  | { readonly kind: 'refused'; readonly why: PhotoRefusal };

/** Where a photo was taken: at a place of the village, or in a house. */
export type PhotoPlace = PlaceId | 'home' | 'house';

/** What is written on a postcard besides its picture. */
export interface PhotoFacts {
  /** Whose camera it was; null for the player's own. */
  readonly by: string | null;
  /** Where; null where the village has no name for it. */
  readonly place: PhotoPlace | null;
  /** The players on it, from left to right; one who has no name yet is left out. */
  readonly names: readonly string[];
  readonly day: number;
  readonly part: DayPart;
}
