import type { HomePlaces } from '../pastimes/HomePlaces';
import type { HomeMeal } from '../world/AreaLife';
import type { Homestead } from '../world/Homestead';

/**
 * Where the player lives, which can change: among friends everybody moves into a house of their
 * own, and back into the one by the gate afterwards. `places` and `meal` are the same objects all
 * the time and say where everything is in the house that they live in now, so whoever has them
 * need not know of any of this.
 */
export class Residence {
  readonly places: HomePlaces;
  readonly meal: HomeMeal;
  readonly homesteads: readonly Homestead[];
  #homestead: Homestead;

  private constructor(homesteads: readonly Homestead[], first: Homestead) {
    this.homesteads = homesteads;
    this.#homestead = first;
    this.places = structuredClone(first.places);
    this.meal = structuredClone(first.meal);
  }

  /** In the first of these houses; null where there are none. */
  static in(homesteads: readonly Homestead[]): Residence | null {
    const [first] = homesteads;
    return first ? new Residence(homesteads, first) : null;
  }

  /** The house that the player lives in, and which of all it is. */
  get homestead(): Homestead {
    return this.#homestead;
  }

  get index(): number {
    return this.homesteads.indexOf(this.#homestead);
  }

  /** The player lives in another house from now on. Returns whether it is another one. */
  moveTo(index: number): boolean {
    const homestead = this.homesteads[index];
    if (!homestead || homestead === this.#homestead) return false;
    this.#homestead = homestead;
    rewrite(this.places, homestead.places);
    rewrite(this.meal, homestead.meal);
    return true;
  }
}

const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;

/** Makes one thing say the same as another, down to its smallest part, and stay the same object. */
function rewrite(target: object, source: object): void {
  if (Array.isArray(target) && Array.isArray(source)) target.length = source.length;
  for (const key of Object.keys(target)) if (!(key in source)) Reflect.deleteProperty(target, key);
  for (const [key, value] of Object.entries(source) as [string, unknown][]) {
    const held: unknown = Reflect.get(target, key);
    if (isObject(value) && isObject(held)) rewrite(held, value);
    else Reflect.set(target, key, isObject(value) ? structuredClone(value) : value);
  }
}
