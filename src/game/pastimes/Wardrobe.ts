import type { OutfitId } from '../../data/outfits';
import { WARDROBE_CONFIG as CONFIG } from '../../data/pastimes';
import type { Point3 } from '../physics/CollisionWorld';
import { isInside, shareRoom, type HomePlaces } from './HomePlaces';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

/** What there is to wear: the player's `ProgressSystem` is one. */
export interface Clothes {
  readonly outfit: OutfitId;
  /** Everything they have earned, in the order in which it hangs there. */
  readonly closet: readonly OutfitId[];
  wear(outfit: OutfitId): boolean;
}

/** The wardrobe at home: each time one reaches into it one comes out in the next outfit. */
export class Wardrobe implements Pastime {
  readonly id = 'wardrobe';
  readonly action = 'dress';
  readonly target = 'wardrobe';
  readonly active = false;
  readonly carries = null;
  readonly gauge = null;
  readonly #home: HomePlaces;
  readonly #clothes: Clothes;
  readonly #emit: OnPastime;
  /** For so long what they have put on is still told. */
  #told = 0;

  constructor(home: HomePlaces, clothes: Clothes, emit: OnPastime) {
    this.#home = home;
    this.#clothes = clothes;
    this.#emit = emit;
  }

  get attended(): boolean {
    return this.#told > 0;
  }

  /** The outfit they have on; or that there is nothing else yet. */
  get line(): string {
    return this.#clothes.closet.length > 1 ? this.#clothes.outfit : 'only';
  }

  get count(): number {
    return this.#clothes.closet.indexOf(this.#clothes.outfit) + 1;
  }

  get total(): number {
    return this.#clothes.closet.length;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    const { wardrobe } = this.#home;
    if (riding || !isInside(this.#home, player) || !shareRoom(this.#home, player, wardrobe))
      return Infinity;
    const distance = away(player, wardrobe);
    return distance <= CONFIG.reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    const { closet, outfit } = this.#clothes;
    const next = closet[(closet.indexOf(outfit) + 1) % closet.length];
    this.#told = CONFIG.told;
    if (next === undefined || next === outfit) return;
    this.#clothes.wear(next);
    // Round to whoever is to admire it.
    player.face(player.facing + Math.PI);
    this.#emit('dress', this.id);
  }

  update(dt: number): void {
    this.#told = Math.max(this.#told - dt, 0);
  }

  leave(): void {
    // There is nothing to break off.
  }

  reset(): void {
    this.#told = 0;
  }
}
