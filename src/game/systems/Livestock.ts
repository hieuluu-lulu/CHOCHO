import {
  BREEDS,
  BROOD_NIGHTS,
  BROOD_ROOM,
  CAGE_ROOM,
  EGG_ROOM,
  FOWL_IDS,
  NEST_ROOM,
  STOCK_IDS,
  yardCode,
  type AnimalLook,
  type Cage,
  type FowlId,
  type Growth,
  type PenLook,
  type StockId,
  type YardLook,
} from '../../data/livestock';
import type { SavedAnimal, SavedPen, SavedStock } from '../save/saveSchema';
import { escapee } from './pigEscape';

/** One animal: how many days it has grown, and whether it is a cock. */
interface Animal {
  readonly grown: number;
  readonly cock: boolean;
}

/** One kind of them. What happens overnight is worked out when it is asked for: see `#wake`. */
interface Pen {
  animals: (Animal | null)[];
  /** The day on which they were fed last; 0 for never. */
  fedOn: number;
  eggs: number;
}

const free = (id: StockId): (Animal | null)[] =>
  Array.from({ length: BREEDS[id].room }, () => null);
/** One chicken in four is a cock, and never the first two. */
const COCK_EVERY = 4;

/**
 * Hens, ducks and pigs behind the player's house: who lives there, how far each has grown, and what
 * they have laid. Over the night after a day on which they were fed all of a kind grow by a day, and
 * the grown ones lay an egg each. A hen can be left to sit on some eggs, and has chicks two nights
 * later. In the bamboo cage somebody is carried home from the market, or to it.
 */
export class Livestock {
  readonly #today: () => number;
  readonly #onChange: () => void;
  readonly #pens: Record<StockId, Pen> = {
    chicken: { animals: free('chicken'), fedOn: 0, eggs: 0 },
    duck: { animals: free('duck'), fedOn: 0, eggs: 0 },
    pig: { animals: free('pig'), fedOn: 0, eggs: 0 },
  };
  /** Eggs in the basket for the market. */
  readonly #basket: Record<FowlId, number> = { chicken: 0, duck: 0 };
  /** What is in the cage, and how far those have grown. */
  #cage: Cage | null = null;
  #caged: Animal[] = [];
  #brood = 0;
  #broodSince = 0;
  #washedOn = 0;
  /** The day on which a pig got out of its sty last; 0 for never. */
  #escapedOn = 0;
  /** Counts the chickens there have been: by that one in four is a cock. */
  #hatched = 0;
  /** The day up to which all of this has been worked out; 0 before anything lives here. */
  #day = 0;
  #look: YardLook | null = null;

  /** `today` is the day of the village, counted from 1. */
  constructor(today: () => number, onChange: () => void = () => undefined) {
    this.#today = today;
    this.#onChange = onChange;
  }

  /** How it all looks today. The same object until something about it changes. */
  get look(): YardLook {
    this.#wake();
    const today = this.#today();
    this.#look ??= {
      pens: {
        chicken: this.#lookOf('chicken', today),
        duck: this.#lookOf('duck', today),
        pig: this.#lookOf('pig', today),
      },
      brood: this.#brood,
      clean: this.#washedOn === today,
    };
    return this.#look;
  }

  /** The same as one number, for friends who come to see it. */
  get code(): number {
    return yardCode(this.look);
  }

  /** Whether nobody lives here, and nothing has been laid. */
  get isEmpty(): boolean {
    return (
      this.produce === 0 &&
      this.#cage === null &&
      STOCK_IDS.every((id) => this.count(id) === 0 && this.#pens[id].eggs === 0)
    );
  }

  /** How many of a kind live here, and how many more there is room for, with those in the cage. */
  count(id: StockId): number {
    return this.#pens[id].animals.filter((animal) => animal !== null).length;
  }

  roomFor(id: StockId): number {
    const caged = this.#cage?.id === id ? this.#cage.count : 0;
    const eggs = id === 'chicken' ? this.#brood : 0;
    return Math.max(BREEDS[id].room - this.count(id) - caged - eggs, 0);
  }

  /** What is carried in the cage; null without one. The same object until that changes. */
  get cage(): Cage | null {
    return this.#cage;
  }

  /** How many more of these go into the cage as it is, and find room at home. */
  cageRoom(id: StockId, grown = false): number {
    const cage = this.#cage;
    if (cage && (cage.id !== id || cage.grown !== grown)) return 0;
    const most = id === 'pig' ? CAGE_ROOM.pig : grown ? CAGE_ROOM.fowl : CAGE_ROOM.young;
    const left = most - (cage?.count ?? 0);
    return grown ? left : Math.min(left, this.roomFor(id));
  }

  /** A young one that has been paid for goes into the cage. */
  buy(id: StockId): boolean {
    if (this.cageRoom(id) <= 0) return false;
    this.#stow(id, this.#young(id), false);
    this.#changed();
    return true;
  }

  /** One that lives here is caught and put into the cage: a grown fowl, or a pig that is still small. */
  catch(id: StockId, slot: number): boolean {
    this.#wake();
    const animal = this.#pens[id].animals[slot];
    if (!animal || (id === 'pig') === (this.#growthOf(id, animal) === 'grown')) return false;
    const grown = id !== 'pig';
    if (this.cageRoom(id, grown) <= 0 || (id === 'chicken' && slot === this.#sitter)) return false;
    this.#pens[id].animals[slot] = null;
    this.#stow(id, animal, grown);
    this.#changed();
    return true;
  }

  /** The cage is opened behind the house. Returns the places that its guests have taken. */
  open(): readonly number[] {
    this.#wake();
    const cage = this.#cage;
    if (!cage) return [];
    const { animals } = this.#pens[cage.id];
    const slots: number[] = [];
    for (const animal of this.#caged) {
      const slot = animals.indexOf(null);
      if (slot < 0) break;
      animals[slot] = animal;
      slots.push(slot);
    }
    this.#cage = null;
    this.#caged = [];
    this.#changed();
    return slots;
  }

  /** Whoever goes on raising them takes over the grown ones in the cage. Returns what they pay. */
  give(): number {
    const cage = this.#cage;
    if (!cage?.grown) return 0;
    this.#cage = null;
    this.#caged = [];
    this.#changed();
    return BREEDS[cage.id].worth * cage.count;
  }

  /** The same for a grown pig that has come along on its own feet. */
  givePig(slot: number): number {
    this.#wake();
    const pig = this.#pens.pig.animals[slot];
    if (!pig || this.#growthOf('pig', pig) !== 'grown') return 0;
    this.#pens.pig.animals[slot] = null;
    this.#changed();
    return BREEDS.pig.worth;
  }

  /** Feeds all of a kind, once a day. False if there is nobody to be fed, or they have been. */
  feed(id: StockId): boolean {
    this.#wake();
    const today = this.#today();
    if (this.count(id) === 0 || this.#pens[id].fedOn === today) return false;
    this.#pens[id].fedOn = today;
    this.#changed();
    return true;
  }

  isHungry(id: StockId): boolean {
    return this.count(id) > 0 && this.#pens[id].fedOn !== this.#today();
  }

  /** Washes the pigs, once a day. */
  wash(): boolean {
    this.#wake();
    const today = this.#today();
    if (this.count('pig') === 0 || this.#washedOn === today) return false;
    this.#washedOn = today;
    this.#changed();
    return true;
  }

  /** Takes the eggs out of the straw, as many as go into the basket. Returns how many. */
  gather(id: FowlId): number {
    this.#wake();
    const pen = this.#pens[id];
    const many = Math.min(pen.eggs, EGG_ROOM - this.produce);
    if (many <= 0) return 0;
    pen.eggs -= many;
    this.#basket[id] += many;
    this.#changed();
    return many;
  }

  /** So many eggs a hen could be left to sit on now. */
  get broodable(): number {
    this.#wake();
    if (this.#brood > 0 || this.#hen < 0) return 0;
    return Math.min(this.#pens.chicken.eggs, BROOD_ROOM, this.roomFor('chicken'));
  }

  /** Leaves them under her. Returns how many. */
  brood(): number {
    const many = this.broodable;
    if (many === 0) return 0;
    this.#pens.chicken.eggs -= many;
    this.#brood = many;
    this.#broodSince = this.#today();
    this.#changed();
    return many;
  }

  /** How many nights are left until they hatch; 0 while nobody sits. */
  get broodNights(): number {
    this.#wake();
    if (this.#brood === 0) return 0;
    return Math.max(BROOD_NIGHTS - (this.#today() - this.#broodSince), 1);
  }

  /** How far one of them has got; null for a free place. */
  growth(id: StockId, slot: number): Growth | null {
    this.#wake();
    const animal = this.#pens[id].animals[slot];
    return animal ? this.#growthOf(id, animal) : null;
  }

  /** How many more nights until it is grown, if it is fed every day. */
  nightsLeft(id: StockId, slot: number): number {
    this.#wake();
    const animal = this.#pens[id].animals[slot];
    return animal ? Math.max(BREEDS[id].grown - animal.grown, 0) : 0;
  }

  /** The hen that sits on eggs, by her place; null while none does. She is not to be moved. */
  get brooder(): number | null {
    this.#wake();
    const sitter = this.#sitter;
    return sitter < 0 ? null : sitter;
  }

  /** The pig that is going to get out of its sty today, by its place; null for none, or no more. */
  get restless(): number | null {
    this.#wake();
    const { animals } = this.#pens.pig;
    const strong = animals.flatMap((pig, slot) =>
      pig && this.#growthOf('pig', pig) !== 'young' ? [slot] : [],
    );
    return escapee(this.#today(), this.#escapedOn, strong);
  }

  /** It is out: that is it for today, also for whoever loads the game again. */
  escaped(): void {
    this.#escapedOn = this.#today();
    this.#changed();
  }

  /** Eggs in the basket for the market: how many, and what it pays for them. */
  get produce(): number {
    return this.#basket.chicken + this.#basket.duck;
  }

  get worth(): number {
    return FOWL_IDS.reduce((sum, id) => sum + this.#basket[id] * BREEDS[id].egg, 0);
  }

  sell(): number {
    const { worth } = this;
    if (worth === 0) return 0;
    this.#basket.chicken = this.#basket.duck = 0;
    this.#changed();
    return worth;
  }

  /** Takes over what a save says, as far as it makes sense. Nobody is told. */
  restore(saved: SavedStock): void {
    for (const id of STOCK_IDS) {
      const pen = this.#pens[id];
      const { animals = [], fedOn = 0, eggs = 0 } = saved.pens[id] ?? {};
      pen.animals = free(id).map((_, slot) => sound(animals[slot] ?? null));
      pen.fedOn = fedOn;
      pen.eggs = id === 'pig' ? 0 : Math.min(eggs, NEST_ROOM);
    }
    let left = EGG_ROOM;
    for (const id of FOWL_IDS) {
      this.#basket[id] = Math.min(saved.basket[id] ?? 0, left);
      left -= this.#basket[id];
    }
    [this.#brood, this.#broodSince] = [Math.min(saved.brood, BROOD_ROOM), saved.broodSince];
    const { cage } = saved;
    const id = STOCK_IDS.find((each) => each === cage?.id);
    this.#cage = null;
    this.#caged = [];
    if (cage && id)
      for (const animal of cage.animals) {
        const kept = sound(animal);
        // Whoever is in there has a place at home as well, should the cage be opened again.
        const fits = this.cageRoom(id, cage.grown) > 0 && this.roomFor(id) > 0;
        if (kept && fits) this.#stow(id, kept, cage.grown);
      }
    [this.#washedOn, this.#hatched, this.#day] = [saved.washedOn, saved.hatched, saved.day];
    this.#escapedOn = saved.escapedOn;
    if (this.#brood > 0 && this.#sitter < 0) this.#brood = 0;
    this.#look = null;
  }

  save(): SavedStock {
    const penOf = (id: StockId): SavedPen => {
      const { animals, fedOn, eggs } = this.#pens[id];
      return { animals: animals.map((animal) => animal && { ...animal }), fedOn, eggs };
    };
    const { isEmpty } = this;
    return {
      // Nobody at all is no list, as in a save from before there was a yard behind the house.
      pens: isEmpty ? {} : { chicken: penOf('chicken'), duck: penOf('duck'), pig: penOf('pig') },
      basket: isEmpty ? {} : { ...this.#basket },
      cage: this.#cage && {
        id: this.#cage.id,
        grown: this.#cage.grown,
        animals: this.#caged.map((animal) => ({ ...animal })),
      },
      ...{ brood: this.#brood, broodSince: this.#broodSince, washedOn: this.#washedOn },
      ...{ escapedOn: this.#escapedOn, hatched: this.#hatched, day: this.#day },
    };
  }

  /** The hen who sits on eggs, or would: the first grown one; -1 for none. */
  get #hen(): number {
    return this.#pens.chicken.animals.findIndex(
      (animal) => animal !== null && !animal.cock && this.#growthOf('chicken', animal) === 'grown',
    );
  }

  get #sitter(): number {
    return this.#brood > 0 ? this.#hen : -1;
  }

  /**
   * What has happened since anybody looked last. Of the nights that have gone by only the one after
   * the last meal counts: whoever stays away for a week finds everybody as they were a day after it.
   */
  #wake(): void {
    const today = this.#today();
    if (this.#day === today) return;
    this.#look = null;
    for (const id of STOCK_IDS) {
      const pen = this.#pens[id];
      if (pen.fedOn === 0 || pen.fedOn < this.#day || pen.fedOn >= today) continue;
      const layers = pen.animals.filter(
        (animal, slot) =>
          animal !== null &&
          !animal.cock &&
          !(id === 'chicken' && slot === this.#sitter) &&
          this.#growthOf(id, animal) === 'grown',
      ).length;
      if (id !== 'pig') pen.eggs = Math.min(pen.eggs + layers, NEST_ROOM);
      pen.animals = pen.animals.map(
        (animal) => animal && { ...animal, grown: Math.min(animal.grown + 1, BREEDS[id].grown) },
      );
    }
    if (this.#brood > 0 && today - this.#broodSince >= BROOD_NIGHTS) {
      const { animals } = this.#pens.chicken;
      for (; this.#brood > 0; this.#brood -= 1) {
        const slot = animals.indexOf(null);
        if (slot >= 0) animals[slot] = this.#young('chicken');
      }
    }
    this.#day = today;
  }

  #young(id: StockId): Animal {
    if (id !== 'chicken') return { grown: 0, cock: false };
    this.#hatched += 1;
    return { grown: 0, cock: this.#hatched % COCK_EVERY === COCK_EVERY - 1 };
  }

  #stow(id: StockId, animal: Animal, grown: boolean): void {
    this.#caged = [...this.#caged, animal];
    this.#cage = { id, grown, count: this.#caged.length };
  }

  #growthOf(id: StockId, { grown }: Animal): Growth {
    const breed = BREEDS[id];
    return grown >= breed.grown ? 'grown' : grown >= breed.half ? 'half' : 'young';
  }

  #lookOf(id: StockId, today: number): PenLook {
    const { animals, fedOn, eggs } = this.#pens[id];
    return {
      animals: animals.map(
        (animal): AnimalLook | null =>
          animal && {
            growth: this.#growthOf(id, animal),
            cock: animal.cock && this.#growthOf(id, animal) === 'grown',
          },
      ),
      fed: fedOn === today,
      eggs,
    };
  }

  #changed(): void {
    this.#look = null;
    this.#onChange();
  }
}

/** An animal of a save, as far as it is one. */
function sound(animal: SavedAnimal | null): Animal | null {
  return animal && { grown: animal.grown, cock: animal.cock };
}
