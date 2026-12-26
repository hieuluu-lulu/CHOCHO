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

/** Where the player lives: what of it they use, and where. */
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
  /** Two find room on the bed, and two more on a mat beside it. */
  readonly bed: LyingPlace;
  readonly mat: LyingPlace;
  /** In front of the wardrobe. */
  readonly wardrobe: Spot;
  /** Where the shelf for what they have found stands. */
  readonly shelf: Fixture;
  /** The pegs for the hats of whoever sleeps, by their place in the room of friends. */
  readonly hats: readonly Fixture[];
  /** What the home can be furnished with: where each thing goes. */
  readonly furnishings: Readonly<Record<FurnishingSpot, FurnishingPlace>>;
  /** The vegetable beds in the yard: the middle of each, in their order, and the way they lie. */
  readonly garden: { readonly beds: readonly Spot[]; readonly yaw: number };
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
