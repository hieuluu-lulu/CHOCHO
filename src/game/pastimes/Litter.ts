import type { PastimeAction } from '../../data/pastimes';
import {
  PUPPY_COATS,
  PUPPY_CONFIG as CONFIG,
  PUPPY_NAMES,
  puppyName,
  type PuppyCoat,
  type PuppyNameId,
} from '../../data/puppy';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Puppy } from '../systems/Puppy';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

/**
 * Ổ chó con: the litter in the yard at home. One has a look at one puppy after the other, takes
 * the one that one likes best, and gives it a name. The others go to the neighbours then, and the
 * basket is the bed of the one that stays.
 */
export class Litter implements Pastime {
  readonly id = 'litter';
  readonly carries = null;
  readonly target = '';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #nest: Spot;
  readonly #puppy: Pick<Puppy, 'exists' | 'adopt'>;
  readonly #emit: OnPastime;
  /** The one that is looked at; once it has been taken, the name that is tried on it. */
  #pup: PuppyCoat | null = null;
  #name: PuppyNameId | null = null;
  #near = false;

  constructor(nest: Spot, puppy: Pick<Puppy, 'exists' | 'adopt'>, emit: OnPastime) {
    this.#nest = nest;
    this.#puppy = puppy;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#pup !== null;
  }

  /** Whoever stands at the basket is told what is in it. */
  get attended(): boolean {
    return this.#near && !this.#puppy.exists;
  }

  get action(): PastimeAction | null {
    if (this.#name !== null) return 'nextName';
    return this.active ? 'nextPuppy' : 'seePuppies';
  }

  get other(): PastimeAction | null {
    if (this.#name !== null) return 'callPuppy';
    return this.active ? 'takePuppy' : null;
  }

  get subject(): string | null {
    return this.#name === null ? null : puppyName(this.#name);
  }

  get line(): string {
    if (this.#name !== null) return 'name';
    return this.#pup ?? 'litter';
  }

  /** The puppy that somebody has a look at, for whoever shows it; null for none. */
  get pup(): PuppyCoat | null {
    return this.#pup;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.#puppy.exists) return Infinity;
    const distance = away(player, this.#nest);
    return distance <= CONFIG.reach ? distance : Infinity;
  }

  /** Looks at the next puppy, or tries the next name. */
  interact(player: Performer): void {
    if (this.#puppy.exists) return;
    const { position } = player;
    player.face(Math.atan2(position.x - this.#nest.x, position.z - this.#nest.z));
    if (this.#name !== null) this.#name = after(NAME_IDS, this.#name);
    else this.#pup = this.#pup === null ? PUPPY_COATS[0] : after(PUPPY_COATS, this.#pup);
    this.#emit('yip', this.id);
  }

  /** Takes the one that is looked at; or gives it the name that has been tried on it. */
  interactOther(): void {
    if (this.#pup === null) return;
    if (this.#name === null) {
      // Not everybody has to begin with the same name.
      const first = PUPPY_COATS.indexOf(this.#pup) * 2;
      this.#name = NAME_IDS[first % NAME_IDS.length] ?? PUPPY_NAMES[0].id;
      this.#emit('take', this.id);
      return;
    }
    if (!this.#puppy.adopt(this.#pup, this.#name)) return;
    this.leave();
    this.#emit('adopt', this.id);
  }

  update(_dt: number, player: Performer): void {
    const distance = away(player.position, this.#nest);
    this.#near = distance <= CONFIG.reach;
    if (this.active && (distance > CONFIG.leave || this.#puppy.exists)) this.leave();
  }

  leave(): void {
    this.#pup = null;
    this.#name = null;
  }

  reset(): void {
    this.leave();
    this.#near = false;
  }
}

const NAME_IDS: readonly PuppyNameId[] = PUPPY_NAMES.map(({ id }) => id);

function after<Id>(all: readonly Id[], one: Id): Id {
  return all[(all.indexOf(one) + 1) % all.length] ?? one;
}
