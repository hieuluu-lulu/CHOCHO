import {
  BREEDS,
  cageCode,
  STOCK_CONFIG as CONFIG,
  STOCK_IDS,
  type StockId,
} from '../../../data/livestock';
import type { PastimeAction } from '../../../data/pastimes';
import { EXCHANGE_CONFIG as PACE } from '../../../data/work';
import type { LoosePig } from '../../entities/Livestock/LoosePig';
import type { Point3 } from '../../physics/CollisionWorld';
import type { Livestock } from '../../systems/Livestock';
import type { Purse } from '../../systems/Purse';
import type { Exchange, Handing } from '../Exchange';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from '../Pastime';
import type { StockPlace } from './StockPlace';

export interface StockShopSources {
  readonly place: StockPlace;
  readonly livestock: Livestock;
  readonly purse: Purse;
  readonly exchange: Exchange;
  /** The pig that has come along on its rope, if one has. */
  readonly pig: () => LoosePig;
  /** Whether the player would see something at a spot. */
  readonly sees: (x: number, z: number) => boolean;
  readonly emit: OnPastime;
}

/** What she says once the deal is done, or off. */
type Parting = 'poor' | 'bought' | 'given';
/** Why there is nothing to buy: no room at home, or none in the cage, or somebody else is in it. */
type Obstacle = 'full' | 'packed' | 'apart';

const CHEAPEST = Math.min(...STOCK_IDS.map((id) => BREEDS[id].price));
/** So long whoever has asked her for work has it in mind. */
const WISH = 90;
/** Farther from the player than this a pig that has been given away is led off. */
const FAR = 32;

/**
 * Mua con giống: o Lành has chicks, ducklings and piglets in her cages, and holds up one kind after
 * the other. What is paid for goes into the player's own cage. Whoever has grown is handed over to
 * her, for money: she knows somebody who goes on raising them.
 */
export class StockShop implements Pastime {
  readonly id = 'stock-shop';
  readonly gauge = null;
  readonly #sources: StockShopSources;
  #shown: StockId = 'chicken';
  #parting: Parting | null = null;
  #told = 0;
  #wish = 0;
  /** The pig that is hers now, and still stands there. */
  #given: LoosePig | null = null;

  constructor(sources: StockShopSources) {
    this.#sources = sources;
  }

  get active(): boolean {
    return this.#sources.exchange.isFor(this);
  }

  get attended(): boolean {
    return !this.active && this.#told > 0;
  }

  /** Whether she is there. */
  get open(): boolean {
    return !this.#sources.exchange.isDeserted(this.#sources.place.stall);
  }

  /** Whether the player wants a young one, and has asked how to come by the money for it. */
  get wished(): boolean {
    return this.#wish > 0 && this.#sources.purse.money < CHEAPEST;
  }

  /** What she pays for a grown pig. */
  get worthOfPig(): number {
    return BREEDS.pig.worth;
  }

  /** The kind that she holds up; null while nobody looks. */
  get shown(): StockId | null {
    return this.#browses ? this.#shown : null;
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  get action(): PastimeAction | null {
    if (!this.active) return this.#sources.livestock.cage?.grown ? 'giveStock' : 'seeStock';
    if (!this.#browses || this.#obstacle) return null;
    return this.#isAffordable ? 'buyStock' : 'ask';
  }

  get other(): PastimeAction | null {
    return this.#browses ? 'nextStock' : null;
  }

  /** What the one that she holds up costs, or what she pays for those in the cage. */
  get amount(): number | null {
    const { cage } = this.#sources.livestock;
    if (!this.active) return cage?.grown ? BREEDS[cage.id].worth * cage.count : null;
    return this.#browses && !this.#obstacle ? BREEDS[this.#shown].price : null;
  }

  get target(): string {
    return this.active ? this.#shown : 'stock';
  }

  get line(): string {
    if (this.active) return this.#browses ? (this.#obstacle ?? this.#shown) : 'deal';
    return this.#parting ?? 'deal';
  }

  /** How much money there is, and how much it takes. */
  get count(): number | null {
    return this.total === null ? null : this.#sources.purse.money;
  }

  get total(): number | null {
    if (this.active) return this.amount;
    return this.#told > 0 && this.#parting === 'poor' ? CHEAPEST : null;
  }

  /** Whether somebody stands close enough to her to do business. */
  isNear(at: Point3): boolean {
    return away(at, this.#sources.place.stall) <= CONFIG.stall;
  }

  /** Also from the saddle: one gets off for it. */
  distanceFrom(player: Point3): number {
    const near = this.isNear(player) && this.open;
    return near ? away(player, this.#sources.place.stall) : Infinity;
  }

  interact(player: Performer): void {
    const { exchange, livestock, place, emit } = this.#sources;
    if (!this.active) {
      if (!this.open) return;
      if (livestock.cage?.grown) {
        exchange.begin(this, player, place.stall, this.#giving());
      } else {
        this.#shown = this.#first;
        exchange.browse(this, player, place.stall, 'cage');
      }
      this.#told = 0;
      emit('take', this.id);
      return;
    }
    if (!this.#browses || this.#obstacle) return;
    if (this.#isAffordable) {
      this.#wish = 0;
      // As long as another one of these fits in, and there is money for it, she holds one up.
      const { price } = BREEDS[this.#shown];
      const more = livestock.cageRoom(this.#shown) > 1 && this.#sources.purse.money >= price * 2;
      exchange.settleFor(this.#buying(this.#shown), more ? 'cage' : null);
      return;
    }
    this.#wish = WISH;
    exchange.leave();
    this.#say('poor');
    emit('ask', this.id);
  }

  /** Holds up the next kind. */
  interactOther(): void {
    if (!this.#browses) return;
    this.#shown = STOCK_IDS[(STOCK_IDS.indexOf(this.#shown) + 1) % STOCK_IDS.length] ?? 'chicken';
    this.#sources.exchange.show('cage');
    this.#sources.emit('take', this.id);
  }

  /** Takes over the pig that the player has led here on a rope. Returns whether she does. */
  takePig(player: Performer): boolean {
    const { exchange, livestock, purse, place, emit } = this.#sources;
    const pig = this.#sources.pig();
    const { slot, body } = pig;
    if (slot === null || !this.open || exchange.open) return false;
    if (livestock.growth('pig', slot) !== 'grown') return false;
    const rope: Handing = {
      goods: 'rope',
      from: 'player',
      taken: () => {
        const { x, z } = place.rest ?? body;
        pig.follow({ x, z, facing: body.yaw });
        this.#given = pig;
      },
    };
    const notes = this.#notes(BREEDS.pig.worth, 'dealer', () => {
      purse.earn('stock', livestock.givePig(slot));
      this.#say('given');
    });
    exchange.begin(this, player, place.stall, [rope, notes]);
    emit('take', this.id);
    return true;
  }

  update(dt: number, player: Performer, steering: Steering): void {
    this.#seeOff(player);
    if (this.active) {
      this.#sources.exchange.step(dt, player, steering);
      return;
    }
    this.#told = Math.max(this.#told - dt, 0);
    this.#wish = Math.max(this.#wish - dt, 0);
  }

  leave(): void {
    if (this.active) this.#sources.exchange.leave();
  }

  reset(): void {
    this.leave();
    this.#given?.home();
    this.#given = null;
    this.#told = this.#wish = 0;
  }

  get #browses(): boolean {
    return this.active && !this.#sources.exchange.busy;
  }

  get #isAffordable(): boolean {
    return this.#sources.purse.money >= BREEDS[this.#shown].price;
  }

  get #obstacle(): Obstacle | null {
    const { livestock } = this.#sources;
    const { cage } = livestock;
    if (livestock.cageRoom(this.#shown) > 0) return null;
    if (cage && (cage.id !== this.#shown || cage.grown)) return 'apart';
    return livestock.roomFor(this.#shown) > 0 ? 'packed' : 'full';
  }

  /** More of those in the cage, or else a kind for which there is money, and room at home. */
  get #first(): StockId {
    const { livestock, purse } = this.#sources;
    const { cage } = livestock;
    if (cage) return cage.id;
    const fits = STOCK_IDS.filter((id) => livestock.roomFor(id) > 0);
    // Somebody new is more fun than another one of the same.
    const fresh = fits.filter((id) => livestock.count(id) === 0);
    const [first] = [...fresh, ...fits].filter((id) => BREEDS[id].price <= purse.money);
    return first ?? fits[0] ?? 'chicken';
  }

  /** One's own cage goes over, then the money; and back it comes, with one more in it. */
  #buying(id: StockId): readonly Handing[] {
    const { livestock, purse, emit } = this.#sources;
    const { cage } = livestock;
    const count = (cage?.count ?? 0) + 1;
    const own: Handing[] = cage ? [{ goods: 'cage', amount: cageCode(cage), from: 'player' }] : [];
    return [
      ...own,
      this.#notes(BREEDS[id].price, 'player', () => {
        if (livestock.cageRoom(id) > 0 && purse.spend(BREEDS[id].price)) livestock.buy(id);
      }),
      {
        ...{ goods: 'cage', amount: cageCode({ id, grown: false, count }), from: 'dealer' },
        taken: () => {
          this.#say('bought');
          emit('take', this.id);
        },
      },
    ];
  }

  #giving(): readonly Handing[] {
    const { livestock, purse } = this.#sources;
    const { cage } = livestock;
    if (!cage) return [];
    return [
      { goods: 'cage', amount: cageCode(cage), from: 'player', pause: PACE.weigh },
      this.#notes(BREEDS[cage.id].worth * cage.count, 'dealer', () => {
        purse.earn('stock', livestock.give());
        this.#say('given');
      }),
    ];
  }

  #notes(amount: number, from: Handing['from'], paid: () => void): Handing {
    return {
      ...{ goods: 'notes', amount, from, pause: PACE.count },
      taken: () => {
        paid();
        this.#sources.emit('coins', this.id);
      },
    };
  }

  /** Whoever goes on raising it comes for it behind the player's back. */
  #seeOff({ position }: Performer): void {
    const pig = this.#given;
    if (!pig || this.active) return;
    const { x, z } = pig.body;
    if (this.#sources.sees(x, z) && away(position, pig.body) < FAR) return;
    pig.home();
    this.#given = null;
  }

  #say(parting: Parting): void {
    this.#parting = parting;
    this.#told = CONFIG.told;
  }
}
