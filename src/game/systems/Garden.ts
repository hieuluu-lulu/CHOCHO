import {
  BARE_BEDS,
  BASKET_ROOM,
  BED_COUNT,
  CROP_IDS,
  cropOf,
  gardenCode,
  type BedLook,
  type CropId,
  type GardenLook,
} from '../../data/garden';
import type { SavedGarden } from '../save/saveSchema';

/** A bed that has been sown: with what, how many days it has grown, and on which day it was watered. */
interface Bed {
  readonly crop: CropId;
  readonly grown: number;
  /** The day of the last watering; 0 for never. */
  readonly watered: number;
}

/** What there is to do at a bed: sow it, water it, wait for tomorrow, or pick what is ripe. */
export type BedState = 'bare' | 'thirsty' | 'watered' | 'ripe';

/**
 * The vegetable beds of the player's home, and the basket with what has been picked. A crop that
 * was watered on a day has grown by a day once another day has come; one that was not has kept
 * still, and never withers. What is picked waits in the basket until it is sold at the market.
 */
export class Garden {
  readonly #today: () => number;
  readonly #onChange: () => void;
  readonly #beds: (Bed | null)[] = Array.from({ length: BED_COUNT }, () => null);
  readonly #basket = new Map<CropId, number>();
  #look: GardenLook = BARE_BEDS;
  /** The day for which that was worked out; 0 once something has changed. */
  #lookOn = 0;

  /** `today` is the day of the village, counted from 1. */
  constructor(today: () => number, onChange: () => void = () => undefined) {
    this.#today = today;
    this.#onChange = onChange;
  }

  /** How the beds look today. The same object until something about them changes. */
  get look(): GardenLook {
    const today = this.#today();
    if (this.#lookOn === today) return this.#look;
    this.#lookOn = today;
    this.#look = this.#beds.map((bed): BedLook | null => {
      if (!bed) return null;
      const grown = this.#grown(bed);
      const { days } = cropOf(bed.crop);
      if (grown >= days) return { crop: bed.crop, stage: 'ripe', wet: false };
      return { crop: bed.crop, stage: grown > 0 ? 'half' : 'sprout', wet: bed.watered === today };
    });
    return this.#look;
  }

  /** The same as one number, for friends who come to see it. */
  get code(): number {
    return gardenCode(this.look);
  }

  /** How many things there are in the basket, and how many more go into it. */
  get produce(): number {
    let count = 0;
    for (const many of this.#basket.values()) count += many;
    return count;
  }

  get room(): number {
    return BASKET_ROOM - this.produce;
  }

  /** What the market pays for everything in the basket. */
  get worth(): number {
    let worth = 0;
    for (const [id, many] of this.#basket) worth += cropOf(id).price * many;
    return worth;
  }

  /** Whether nothing grows, and nothing has been picked. */
  get isEmpty(): boolean {
    return this.#basket.size === 0 && this.#beds.every((bed) => bed === null);
  }

  stateOf(index: number): BedState {
    const bed = this.#beds[index];
    if (!bed) return 'bare';
    if (this.#grown(bed) >= cropOf(bed.crop).days) return 'ripe';
    return bed.watered === this.#today() ? 'watered' : 'thirsty';
  }

  /** What grows in a bed; null in a bare one. */
  cropAt(index: number): CropId | null {
    return this.#beds[index]?.crop ?? null;
  }

  /** How many more nights it takes until a bed is ripe, if it is watered every day. */
  nightsLeft(index: number): number {
    const bed = this.#beds[index];
    return bed ? cropOf(bed.crop).days - this.#grown(bed) : 0;
  }

  /** Sows a bare bed. The seed has been paid for by then. */
  sow(index: number, crop: CropId): boolean {
    if (index < 0 || index >= BED_COUNT || this.#beds[index]) return false;
    this.#beds[index] = { crop, grown: 0, watered: 0 };
    this.#changed();
    return true;
  }

  /** Waters a bed that has had none today. */
  water(index: number): boolean {
    const bed = this.#beds[index];
    if (!bed || this.stateOf(index) !== 'thirsty') return false;
    this.#beds[index] = { crop: bed.crop, grown: this.#grown(bed), watered: this.#today() };
    this.#changed();
    return true;
  }

  /** Picks what is ripe into the basket, and leaves the bed bare. Null if there is no room for it. */
  harvest(index: number): CropId | null {
    const bed = this.#beds[index];
    if (!bed || this.stateOf(index) !== 'ripe' || this.room <= 0) return null;
    this.#basket.set(bed.crop, (this.#basket.get(bed.crop) ?? 0) + 1);
    this.#beds[index] = null;
    this.#changed();
    return bed.crop;
  }

  /** The basket is emptied at the market. Returns what it was worth. */
  sell(): number {
    const { worth } = this;
    if (this.#basket.size === 0) return 0;
    this.#basket.clear();
    this.#changed();
    return worth;
  }

  /** Takes over what a save says, as far as it makes sense. Nobody is told. */
  restore({ beds, produce }: SavedGarden): void {
    this.#beds.fill(null);
    for (let index = 0; index < BED_COUNT; index += 1) {
      const bed = beds[index];
      const crop = CROP_IDS.find((id) => id === bed?.cropId);
      if (!bed || crop === undefined) continue;
      const grown = Math.min(bed.grown, cropOf(crop).days);
      this.#beds[index] = { crop, grown, watered: bed.wateredOn };
    }
    this.#basket.clear();
    for (const id of CROP_IDS) {
      const many = Math.min(produce[id] ?? 0, this.room);
      if (many > 0) this.#basket.set(id, many);
    }
    this.#lookOn = 0;
  }

  save(): SavedGarden {
    // Nothing but bare beds is no list at all, as in a save from before there was a garden.
    let sown = BED_COUNT;
    while (sown > 0 && !this.#beds[sown - 1]) sown -= 1;
    return {
      beds: this.#beds
        .slice(0, sown)
        .map((bed) => bed && { cropId: bed.crop, grown: bed.grown, wateredOn: bed.watered }),
      produce: Object.fromEntries(this.#basket),
    };
  }

  /** How many days of growth a bed has behind it: a watering counts once the night is over. */
  #grown({ crop, grown, watered }: Bed): number {
    const slept = watered > 0 && watered !== this.#today() ? 1 : 0;
    return Math.min(grown + slept, cropOf(crop).days);
  }

  #changed(): void {
    this.#lookOn = 0;
    this.#onChange();
  }
}
