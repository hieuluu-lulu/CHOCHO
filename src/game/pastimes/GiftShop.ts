import { GIFT_CONFIG as CONFIG, GIFTS, type Gift } from '../../data/feast';
import type { PastimeAction } from '../../data/pastimes';
import { CHEAPEST_GIFT, EXCHANGE_CONFIG as PACE, GIFT_PRICES } from '../../data/work';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Purse } from '../systems/Purse';
import type { Exchange, Handing } from './Exchange';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from './Pastime';

/** What of the player's purse it takes to buy a gift. */
export type ShopPurse = Pick<Purse, 'money' | 'gift' | 'buy'>;

/**
 * Sạp bánh trái: where one buys something for the altar before going to a đám giỗ. One steps up to
 * the table, and whoever sells holds up a basket; there is always another one to be shown. The one
 * that it is to be is paid for first and then handed over. A basket that was bought before is
 * taken back for what it cost. Whoever has too little money is told where there is work.
 */
export class GiftShop implements Pastime {
  readonly id = 'shop';
  readonly gauge = null;
  readonly #stalls: readonly Spot[];
  readonly #purse: ShopPurse;
  /** Whether it is on the altar already: then something else is shown first. */
  readonly #isGiven: (gift: Gift) => boolean;
  readonly #exchange: Exchange;
  readonly #emit: OnPastime;
  /** The basket that is held up. */
  #shown: Gift = GIFTS[0];
  /** Seconds for which the seller still tells of work, and for which the player has it in mind. */
  #advice = 0;
  #wish = 0;
  #thanks = 0;

  constructor(
    stalls: readonly Spot[],
    purse: ShopPurse,
    isGiven: (gift: Gift) => boolean,
    exchange: Exchange,
    emit: OnPastime,
  ) {
    this.#stalls = stalls;
    this.#purse = purse;
    this.#isGiven = isGiven;
    this.#exchange = exchange;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#exchange.isFor(this);
  }

  get attended(): boolean {
    return !this.active && (this.#advice > 0 || this.#thanks > 0);
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  /** Whether the player wants a gift, and has asked how to come by the money for one. */
  get wished(): boolean {
    return this.#wish > 0 && this.#purse.gift === null;
  }

  /** Whether the player has the money for one. */
  get affordable(): boolean {
    return this.#purse.money >= CHEAPEST_GIFT;
  }

  get action(): PastimeAction | null {
    if (!this.active) return 'shop';
    if (this.#exchange.busy) return null;
    if (this.#price > this.#purse.money) return 'ask';
    return this.#purse.gift ? 'swap' : 'gift';
  }

  get other(): PastimeAction | null {
    return this.active && !this.#exchange.busy ? 'browse' : null;
  }

  get target(): string {
    return this.active ? this.#shown : 'gifts';
  }

  /** What the one that is held up costs, on top of the one that is handed back for it. */
  get amount(): number | null {
    return this.active && !this.#exchange.busy ? this.#price : null;
  }

  get line(): string {
    if (this.active) return this.#exchange.busy ? 'deal' : this.#shown;
    return this.#advice > 0 ? 'ask' : 'thanks';
  }

  /** How much money there is, and how much it takes. */
  get count(): number | null {
    return this.total === null ? null : this.#purse.money;
  }

  get total(): number | null {
    if (this.active) return this.#exchange.busy ? null : GIFT_PRICES[this.#shown];
    return this.#advice > 0 ? CHEAPEST_GIFT : null;
  }

  /** Also from the saddle: one gets off for it. */
  distanceFrom(player: Point3): number {
    const stall = this.#nearest(player);
    const open = stall && !this.#exchange.isDeserted(stall);
    const distance = open ? away(player, stall) : Infinity;
    return distance <= CONFIG.stall ? distance : Infinity;
  }

  interact(player: Performer): void {
    if (!this.active) {
      const stall = this.#nearest(player.position);
      if (!stall) return;
      this.#shown = this.#first;
      this.#thanks = 0;
      this.#exchange.browse(this, player, stall, this.#shown);
      this.#emit('take', this.id);
      return;
    }
    if (this.#exchange.busy) return;
    if (this.#price <= this.#purse.money) {
      this.#wish = 0;
      this.#advice = 0;
      this.#exchange.settleFor(this.#deal(this.#shown, this.#price));
      return;
    }
    this.#wish = CONFIG.wish;
    this.#advice = CONFIG.advice;
    this.#exchange.leave();
    this.#emit('ask', this.id);
  }

  /** Holds up the next one. */
  interactOther(): void {
    if (!this.active || this.#exchange.busy) return;
    this.#shown = this.#after(this.#shown);
    this.#exchange.show(this.#shown);
    this.#emit('take', this.id);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    if (this.active) {
      this.#exchange.step(dt, player, steering);
      return;
    }
    this.#thanks = Math.max(this.#thanks - dt, 0);
    this.#advice = Math.max(this.#advice - dt, 0);
    this.#wish = Math.max(this.#wish - dt, 0);
  }

  leave(): void {
    if (this.active) this.#exchange.leave();
  }

  reset(): void {
    this.leave();
  }

  get #price(): number {
    const { gift } = this.#purse;
    return GIFT_PRICES[this.#shown] - (gift ? GIFT_PRICES[gift] : 0);
  }

  /** The old basket goes back, then what one of the two owes the other, and here is the new one. */
  #deal(gift: Gift, price: number): readonly Handing[] {
    const old = this.#purse.gift;
    const buy = (): void => {
      this.#purse.buy(gift, price);
    };
    const back: Handing[] = old ? [{ goods: old, from: 'player' }] : [];
    const pays: Handing[] =
      price === 0
        ? []
        : [
            {
              goods: 'notes',
              amount: Math.abs(price),
              from: price > 0 ? 'player' : 'dealer',
              pause: PACE.count,
              taken: () => {
                buy();
                this.#emit('coins', this.id);
              },
            },
          ];
    return [
      ...back,
      ...pays,
      {
        goods: gift,
        from: 'dealer',
        taken: () => {
          if (price === 0) buy();
          this.#thanks = CONFIG.sold;
          this.#emit('take', this.id);
        },
      },
    ];
  }

  /** One that is not on the altar yet, if there is any, and that there is money for. */
  get #first(): Gift {
    const others = GIFTS.filter((gift) => gift !== this.#purse.gift);
    const fresh = others.filter((gift) => !this.#isGiven(gift));
    const [next = GIFTS[0]] = [...fresh, ...others];
    return next;
  }

  #after(shown: Gift): Gift {
    const at = GIFTS.indexOf(shown) + 1;
    const order = [...GIFTS.slice(at), ...GIFTS.slice(0, at)];
    return order.find((gift) => gift !== this.#purse.gift) ?? shown;
  }

  #nearest(player: Point3): Spot | null {
    return this.#stalls.reduce<Spot | null>(
      (best, stall) => (best && away(player, best) <= away(player, stall) ? best : stall),
      null,
    );
  }
}
