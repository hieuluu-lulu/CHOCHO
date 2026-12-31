import type { FurnishingSpot } from '../../data/furnishings';
import type { Spot } from '../navigation/Spot';
import type { Bounds, Point3 } from '../physics/CollisionWorld';

/** Where somebody lies down: the spot under their hips, and the way their feet point. */
export interface LyingPlace extends Spot {
  readonly yaw: number;
  readonly floor: number;
  /** How high above the floor they lie. */
  readonly height: number;
  /** Where they get up, and look from there. */
  readonly out: Spot & { readonly yaw: number };
}

/** A spot, and the way somebody looks who stands there: at whatever it is about. */
export interface Stand extends Spot {
  readonly yaw: number;
}

/**
 * The yard behind the house, where hens, ducks and pigs are raised. One comes into it by the back
 * door of the kitchen, or from outside by a gate in its hedge.
 */
export interface BackyardPlace {
  /** All of its ground, within the hedge. */
  readonly bounds: Bounds;
  /** Before the back door, outside; and inside the gate. */
  readonly door: Stand;
  readonly gate: Stand;
  /** The floor of the sty, where the pigs are at home, and the gap by which they get out. */
  readonly sty: {
    readonly floor: Bounds;
    readonly gap: Spot;
    /** Where the bran goes, by its middle; and where one stands to pour it, to wash and to scratch. */
    readonly trough: Stand;
    readonly stand: Stand;
    /** Where each of them sleeps. */
    readonly beds: readonly Spot[];
  };
  /** Mud to lie in, out in the yard. */
  readonly mud: Spot & { readonly radius: number };
  /** The coop: its little door, the straw in which they lay, and where one stands to reach into it. */
  readonly coop: {
    readonly hatch: Spot;
    readonly nest: Spot & { readonly y: number };
    readonly stand: Stand;
  };
  /** Where grain is strewn for the hens, and where one stands to do it. */
  readonly pan: Spot;
  readonly strew: Stand;
  /** The pond: an oval, and how high its water stands; and the bank where the ducks get in and out. */
  readonly pond: {
    readonly x: number;
    readonly z: number;
    readonly halfX: number;
    readonly halfZ: number;
    readonly level: number;
    readonly bank: Spot;
    /** From where one throws them grain. */
    readonly stand: Stand;
  };
  /** Their hut, with straw in it. */
  readonly hut: {
    readonly hatch: Spot;
    readonly nest: Spot & { readonly y: number };
    readonly stand: Stand;
  };
  /** The jar with the bran and the bucket beside it; and the pole with which one drives a flock home. */
  readonly bran: Stand;
  readonly pole: Stand;
  /** What nobody walks through, whoever goes about here: the sty, coop, hut and pond, from above. */
  readonly solid: readonly Bounds[];
}

/** Where the player, or a friend of theirs, lives: what of it they use, and where. */
export interface HomePlaces {
  /** In the yard, before the house: the way home leads there. */
  readonly yard: Spot;
  /** Where boards hang at the gate that say who lives there: their lower edges. */
  readonly nameBoards: readonly NameBoardPlace[];
  /** Friends of theirs in the hamlet, who have a board with their name at their own house too. */
  readonly neighbours: readonly {
    readonly name: string;
    readonly boards: readonly NameBoardPlace[];
  }[];
  /** The house within its walls, out to the threshold, and how high its floor is. */
  readonly room: Bounds;
  /** The rooms into which it is divided by walls: nobody reaches through one. */
  readonly rooms: readonly Bounds[];
  readonly floor: number;
  readonly bed: LyingPlace;
  /** In front of the wardrobe. */
  readonly wardrobe: Spot;
  /** Where the shelf for what they have found stands. */
  readonly shelf: Fixture;
  /** The peg for the hat of whoever sleeps. */
  readonly hat: Fixture;
  /** What the home can be furnished with: where each thing goes. */
  readonly furnishings: Readonly<Record<FurnishingSpot, FurnishingPlace>>;
  /** The vegetable beds in the yard: the middle of each, in their order, and the way they lie. */
  readonly garden: { readonly beds: readonly Spot[]; readonly yaw: number };
  /** The yard behind the house. */
  readonly backyard: BackyardPlace;
  /** The basket with the puppies, which look that way out of it, and the bowl beside it. */
  readonly puppy: { readonly nest: Spot & { readonly yaw: number }; readonly bowl: Spot };
}

/** Something that has its place in the house, and the way that its front looks. */
export interface Fixture extends Spot {
  readonly y: number;
  readonly yaw: number;
}

/** A board that hangs from a beam overhead, or from an arm that is so long to its left. */
export interface NameBoardPlace extends Fixture {
  readonly arm?: number;
}

/** Where something that is bought for the house goes, and where one stands to set about it. */
export interface FurnishingPlace extends Fixture {
  readonly stand: Spot;
}

const contains = ({ minX, maxX, minZ, maxZ }: Bounds, { x, z }: Spot): boolean =>
  x > minX && x < maxX && z > minZ && z < maxZ;

/** Whether two spots of the house are in the same room, with no wall between them. */
export function shareRoom({ rooms }: HomePlaces, one: Spot, other: Spot): boolean {
  return rooms.some((room) => contains(room, one) && contains(room, other));
}

/** Whether somebody is in the house, and not behind its wall. */
export function isInside({ room, floor }: HomePlaces, { x, y, z }: Point3): boolean {
  return contains(room, { x, z }) && y > floor - 0.1;
}
