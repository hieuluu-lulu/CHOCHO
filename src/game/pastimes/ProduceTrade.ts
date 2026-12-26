import { PRODUCE_TRADE_CONFIG as CONFIG } from '../../data/garden';
import type { PastimeAction } from '../../data/pastimes';
import { EXCHANGE_CONFIG as PACE } from '../../data/work';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Garden } from '../systems/Garden';
import type { Purse } from '../systems/Purse';
import type { Exchange } from './Exchange';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from './Pastime';

/** The basket with what has been picked: the player's `Garden` has it. */
export type Produce = Pick<Garden, 'produce' | 'worth' | 'sell'>;

/**
 * Bán rau: whoever sells greens at the market also buys what a child has grown at home. They are
 * handed the basket, look through what is in it, all of it, and count out the money for it.
 */
export class ProduceTrade implements Pastime {
  readonly id = 'produce';
  readonly target = 'produce';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #buyers: readonly Spot[];
  readonly #produce: Produce;
  readonly #purse: Pick<Purse, 'earn'>;
  readonly #exchange: Exchange;
  readonly #emit: OnPastime;
  #thanks = 0;

  constructor(
    buyers: readonly Spot[],
    produce: Produce,
    purse: Pick<Purse, 'earn'>,
    exchange: Exchange,
    emit: OnPastime,
  ) {
    this.#buyers = buyers;
    this.#produce = produce;
    this.#purse = purse;
    this.#exchange = exchange;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#exchange.isFor(this);
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  /** Whoever has just sold their basket is told what the seller has to say to it. */
  get attended(): boolean {
    return this.#thanks > 0;
  }

  get line(): string {
    return this.active && this.#thanks === 0 ? 'weigh' : 'sold';
  }

  get action(): PastimeAction | null {
    return this.active ? null : 'sellProduce';
  }

  get amount(): number | null {
    return this.active ? null : this.#produce.worth;
  }

  /** Also from the saddle: one gets off for it. */
  distanceFrom(player: Point3): number {
    if (this.#produce.produce === 0) return Infinity;
    const buyer = this.#nearest(player);
    const open = buyer && !this.#exchange.isDeserted(buyer);
    const distance = open ? away(player, buyer) : Infinity;
    return distance <= CONFIG.reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    const buyer = this.#nearest(player.position);
    if (this.active || !buyer || this.#produce.produce === 0) return;
    this.#thanks = 0;
    this.#exchange.begin(this, player, buyer, [
      {
        goods: 'greens',
        from: 'player',
        taken: () => {
          this.#emit('take', this.id);
        },
      },
      {
        goods: 'notes',
        amount: this.#produce.worth,
        from: 'dealer',
        pause: PACE.weigh,
        taken: () => {
          this.#purse.earn('garden', this.#produce.sell());
          this.#thanks = CONFIG.thanks;
          this.#emit('coins', this.id);
        },
      },
    ]);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    if (this.active) this.#exchange.step(dt, player, steering);
    else this.#thanks = Math.max(this.#thanks - dt, 0);
  }

  leave(): void {
    if (this.active) this.#exchange.leave();
  }

  reset(): void {
    this.leave();
    this.#thanks = 0;
  }

  #nearest(player: Point3): Spot | null {
    return this.#buyers.reduce<Spot | null>(
      (best, buyer) => (best && away(player, best) <= away(player, buyer) ? best : buyer),
      null,
    );
  }
}
