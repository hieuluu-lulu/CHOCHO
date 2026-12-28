import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import type { Vegetable } from '../../world/kit/gardenBed';
import type { Stand } from '../group/Stand';

/** Something that is ripe: where it lies, and where one stands to pick it. */
export interface RipeSpot extends Spot {
  /** Height of the bed under it. */
  readonly y: number;
  readonly crop: Vegetable;
  readonly stand: Spot;
}

/** Where hái trộm rau is played: a garden beside a road. */
export interface RaidPlace {
  /** Only in here is anybody caught. */
  readonly garden: Bounds;
  /** All that those of the village walk on: the garden, and the road before it. */
  readonly ground: Bounds;
  /** Where everything goes, out on the road. */
  readonly basket: Spot;
  /** Where one asks the children along, and where they stand about until then. */
  readonly meeting: Spot;
  readonly kids: readonly Stand[];
  /** Where bà Tám sits and dozes, before the edge of a bed so high; and where a guard sits. */
  readonly bench: { readonly granny: Stand; readonly guard: Stand; readonly height: number };
  /** Where she stops on her round. */
  readonly lookouts: readonly Spot[];
  /** By the number that each has in the game, `RIPE_COUNT` of them. */
  readonly ripe: readonly RipeSpot[];
}
