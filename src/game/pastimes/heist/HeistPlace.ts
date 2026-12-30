import type { YardDogId } from '../../../data/dogs';
import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import type { Stand } from '../group/Stand';

/** Where lấy lại dép is played: a yard with a hedge round it, beside a path. */
export interface HeistPlace {
  /** Inside the hedge: only in here is anybody noticed. */
  readonly yard: Bounds;
  /** All that those of the village walk on: the yard, the way round it, and the path. */
  readonly ground: Bounds;
  /** Where one stands to dangle the fish, looking in; and where each of the dogs comes to for it. */
  readonly lure: Stand;
  readonly begging: Readonly<Record<YardDogId, Spot>>;
  /** The pile of bricks from which one looks over the hedge, and how high it is. */
  readonly lookout: Stand & { readonly height: number };
  /** The hole in the hedge: a step before it, and a step behind it. */
  readonly hole: { readonly outside: Spot; readonly inside: Spot };
  /** The sandals, by the number that each pair has in the game: `PAIR_COUNT` of them. */
  readonly heap: readonly (Stand & { readonly y: number })[];
  /** Where everything goes, out by the path. */
  readonly basket: Spot;
  /** Where one is asked along, and where the children and those with one bare foot stand. */
  readonly meeting: Spot;
  readonly kids: readonly Stand[];
  readonly victims: readonly Stand[];
  /** Where each of the dogs is at home in the yard, and the way it faces. */
  readonly dogs: Readonly<Record<YardDogId, Stand>>;
}
