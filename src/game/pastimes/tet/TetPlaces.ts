import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import type { LanternLine } from '../../world/kit/lanternLine';
import type { Stand } from '../group/Stand';

/** Where Tết is celebrated in an area. */
export interface TetPlaces {
  /** Where the pot with the cakes boils, and who sees to the fire. */
  readonly pot: Spot;
  readonly stoker: Stand;
  /** On the mat: the seats that are free, those who wrap already, and how thick it is. */
  readonly seats: readonly Stand[];
  readonly wrappers: readonly Stand[];
  readonly mat: number;
  /** Where what goes into a cake stands on it. */
  readonly bowls: Readonly<Record<'leaves' | 'rice' | 'beans' | 'pork', Spot>>;
  /** Who sells flowers before the market. */
  readonly sellers: readonly Stand[];
  /** The road along which the lion goes, there and back, and where it stops to dance. */
  readonly parade: {
    readonly z: number;
    readonly west: number;
    readonly east: number;
    readonly stops: readonly number[];
  };
  readonly lines: readonly LanternLine[];
  /** The fields over which the fireworks go up. */
  readonly sky: Bounds;
}
