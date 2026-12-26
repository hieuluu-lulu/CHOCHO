import {
  FURNISHING_IDS,
  FURNISHING_SPOTS,
  UNFURNISHED,
  furnishedCode,
  spotOf,
  type Furnished,
  type FurnishingId,
  type FurnishingSpot,
} from '../../data/furnishings';
import type { SavedHome } from '../save/saveSchema';

/**
 * How the player has furnished their home: what they have bought for it, and which of it stands
 * at each spot of the room. What is bought once is theirs for good, also when something else
 * stands in its place.
 */
export class Furnishings {
  readonly #onChange: () => void;
  readonly #owned = new Set<FurnishingId>();
  #placed: Furnished = UNFURNISHED;
  #code = 0;

  constructor(onChange: () => void = () => undefined) {
    this.#onChange = onChange;
  }

  /** What stands at each spot. A new object after every change. */
  get placed(): Furnished {
    return this.#placed;
  }

  /** The same as one number, for friends who come to see it. */
  get code(): number {
    return this.#code;
  }

  /** How many things have been bought. */
  get count(): number {
    return this.#owned.size;
  }

  owns(id: FurnishingId): boolean {
    return this.#owned.has(id);
  }

  /** Something new for the house: it is theirs, and stands at its spot at once. */
  add(id: FurnishingId): void {
    this.#owned.add(id);
    this.#set(spotOf(id), id);
    this.#onChange();
  }

  /**
   * Puts something of theirs at a spot, or nothing. Returns false for what is not theirs, or
   * does not belong there.
   */
  put(spot: FurnishingSpot, id: FurnishingId | null): boolean {
    if (id !== null && (!this.#owned.has(id) || spotOf(id) !== spot)) return false;
    if (this.#placed[spot] === id) return true;
    this.#set(spot, id);
    this.#onChange();
    return true;
  }

  /** Takes over what a save says, as far as it makes sense. Nobody is told. */
  restore({ ownedIds, placed }: SavedHome): void {
    this.#owned.clear();
    for (const id of FURNISHING_IDS) if (ownedIds.includes(id)) this.#owned.add(id);
    const kept: Record<FurnishingSpot, FurnishingId | null> = { ...UNFURNISHED };
    for (const spot of FURNISHING_SPOTS) {
      const id = FURNISHING_IDS.find((each) => each === placed[spot]);
      if (id !== undefined && this.#owned.has(id) && spotOf(id) === spot) kept[spot] = id;
    }
    this.#placed = kept;
    this.#code = furnishedCode(kept);
  }

  save(): SavedHome {
    const placed = FURNISHING_SPOTS.flatMap((spot) => {
      const id = this.#placed[spot];
      return id === null ? [] : [[spot, id] as const];
    });
    return { ownedIds: [...this.#owned], placed: Object.fromEntries(placed) };
  }

  #set(spot: FurnishingSpot, id: FurnishingId | null): void {
    this.#placed = { ...this.#placed, [spot]: id };
    this.#code = furnishedCode(this.#placed);
  }
}
