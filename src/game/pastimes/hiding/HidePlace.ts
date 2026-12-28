import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';

/** Somewhere to stand, and the way one faces there. */
export interface Stand extends Spot {
  readonly yaw: number;
}

/** Where trốn tìm is played: a place full of people. */
export interface HidePlace {
  /** Nobody hides outside of this. */
  readonly bounds: Bounds;
  /** Where whoever seeks shuts their eyes and counts. */
  readonly counting: Stand;
  /** The yaw at which whoever has counted turns round to all of it. */
  readonly outlook: number;
  /** Where one asks the children for a game, and where they stand about until then. */
  readonly meeting: Spot;
  readonly kids: readonly Stand[];
  /** Where a child can hide: free spots that somebody of the place might stand at. */
  readonly hideouts: readonly Stand[];
  /** From where a child that seeks looks about. */
  readonly lookouts: readonly Spot[];
}
