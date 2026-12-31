import { GIFTS, type Gift } from '../../data/feast';
import { CREEL_ROOM, FISH_IDS, FISH_PRICES, type FishId, type WorkId } from '../../data/work';
import { NO_JOBS, type SavedJobs, type SavedPurse, type SavedWishes } from '../save/saveSchema';

/** What was earned, and with what; null when something else about the purse has changed. */
export interface Pay {
  readonly work: WorkId;
  readonly amount: number;
}
export type OnPurse = (pay: Pay | null) => void;

/** What is over once it has been paid for. */
const DONE: Readonly<Record<WorkId, Partial<SavedJobs>>> = {
  fish: {},
  planting: { planted: false },
  tea: { tea: null },
  delivery: { parcelFor: '', dented: false },
  garden: {},
  stock: {},
  lixi: {},
};

/** Nobody has been wished a good year. */
const NOBODY: SavedWishes = { day: 0, to: [] };

/** Nobody carries more than this around, whatever a save says. */
const MOST = 99_999_000;

/**
 * What the player has on them that is worth something: their money, the fish in their creel, the
 * gift they have bought, and the work they have not been paid for yet. It is theirs until they
 * spend, sell or give it, also after a night's sleep. Money is no score: whoever wants more of it works more.
 */
export class Purse {
  readonly #onChange: OnPurse;
  #money = 0;
  readonly #fish = new Map<FishId, number>();
  #gift: Gift | null = null;
  #jobs: SavedJobs = NO_JOBS;
  /** Whom they have wished a good year to, and on which day. */
  #wished: SavedWishes = NOBODY;

  constructor(onChange: OnPurse = () => undefined) {
    this.#onChange = onChange;
  }

  get money(): number {
    return this.#money;
  }

  /** What they carry for the altar. */
  get gift(): Gift | null {
    return this.#gift;
  }

  /** How many fish there are in the creel. */
  get fish(): number {
    let count = 0;
    for (const many of this.#fish.values()) count += many;
    return count;
  }

  /** What a fish seller pays for all of them. */
  get worth(): number {
    let worth = 0;
    for (const [id, many] of this.#fish) worth += FISH_PRICES[id] * many;
    return worth;
  }

  get isEmpty(): boolean {
    const { planted, tea, parcelFor } = this.#jobs;
    const idle = !planted && tea === null && parcelFor === '';
    return idle && this.#money === 0 && this.#fish.size === 0 && this.#gift === null;
  }

  /** What has been begun and not been paid for yet. */
  get jobs(): SavedJobs {
    return this.#jobs;
  }

  /** Remembers how far a job has got. */
  note(jobs: Partial<SavedJobs>): void {
    this.#jobs = { ...this.#jobs, ...jobs };
    this.#onChange(null);
  }

  /** Is paid for a job, which is over with that. */
  earn(work: WorkId, amount: number): void {
    if (amount <= 0) return;
    this.#jobs = { ...this.#jobs, ...DONE[work] };
    this.#money = Math.min(this.#money + Math.round(amount), MOST);
    this.#onChange({ work, amount: Math.round(amount) });
  }

  /** Whether somebody old has been wished a good year on that day already. */
  hasWished(day: number, who: number): boolean {
    return this.#wished.day === day && this.#wished.to.includes(who);
  }

  /** They have been, and have given the player an envelope for it. */
  wish(day: number, who: number, amount: number): void {
    if (this.hasWished(day, who)) return;
    const before = this.#wished.day === day ? this.#wished.to : NOBODY.to;
    this.#wished = { day, to: [...before, who] };
    this.earn('lixi', amount);
  }

  /** Puts a fish into the creel. Returns false if there is no room for it. */
  keep(fish: FishId): boolean {
    if (this.fish >= CREEL_ROOM) return false;
    this.#fish.set(fish, (this.#fish.get(fish) ?? 0) + 1);
    this.#onChange(null);
    return true;
  }

  /** Sells all the fish there are. Returns what that made. */
  sellFish(): number {
    const { worth } = this;
    if (worth === 0) return 0;
    this.#fish.clear();
    this.earn('fish', worth);
    return worth;
  }

  /**
   * Takes a gift along for so much; a negative price is change that is handed back. Returns
   * false if there is not enough money for it.
   */
  buy(gift: Gift, price: number): boolean {
    if (price > this.#money) return false;
    this.#money = Math.min(this.#money - price, MOST);
    this.#gift = gift;
    this.#onChange(null);
    return true;
  }

  /** Pays so much for something that is not carried about. Returns false if it is too dear. */
  spend(amount: number): boolean {
    if (amount < 0 || amount > this.#money) return false;
    this.#money -= Math.round(amount);
    this.#onChange(null);
    return true;
  }

  /** The gift is on the altar, and no longer theirs. */
  give(): void {
    if (this.#gift === null) return;
    this.#gift = null;
    this.#onChange(null);
  }

  /** Takes over what a save says, as far as it makes sense. Nobody is told. */
  restore({ money, fish, giftId, jobs, wished = NOBODY }: SavedPurse): void {
    this.#jobs = jobs;
    this.#wished = wished;
    this.#money = Math.min(money, MOST);
    this.#gift = GIFTS.find((gift) => gift === giftId) ?? null;
    this.#fish.clear();
    for (const id of FISH_IDS) {
      const many = Math.min(fish[id] ?? 0, CREEL_ROOM - this.fish);
      if (many > 0) this.#fish.set(id, many);
    }
  }

  save(): SavedPurse {
    return {
      money: this.#money,
      fish: Object.fromEntries(this.#fish),
      giftId: this.#gift ?? '',
      jobs: this.#jobs,
      ...(this.#wished.to.length > 0 ? { wished: this.#wished } : {}),
    };
  }
}
