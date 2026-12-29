import { TOFU_CONFIG as CONFIG } from '../../../data/chances';
import type { MealKind } from '../../../data/feast';
import { SEAT_CONFIG, type PastimeAction } from '../../../data/pastimes';
import { EXCHANGE_CONFIG as PACE } from '../../../data/work';
import type { Spot } from '../../navigation/Spot';
import type { Point3 } from '../../physics/CollisionWorld';
import type { Purse } from '../../systems/Purse';
import type { Dealer, Exchange } from '../Exchange';
import { Feast, type FeastSpot } from '../Feast';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from '../Pastime';
import type { SeatPlace } from '../Seat';

/** Where the seller has put everything down. */
export interface TofuStall extends Spot {
  readonly seller: Dealer;
  /** Where one pays her, and the stool on which one eats. */
  readonly counter: SeatPlace;
  readonly stool: FeastSpot;
}

/** One bowl, eaten on a little stool; it is sat down to from right in front of her. */
const BOWL: MealKind = { id: 'tofu', begins: 'buyTofu', dishes: ['tofu'], reach: 4 };

/**
 * Mua tàu hũ: pay the seller, sit down on her stool, and eat what she ladles into the bowl, one
 * spoonful after another. One gets up by walking. Simulation only.
 */
export class TofuBuying implements Pastime {
  readonly id = 'tofu';
  readonly target = 'tofu';
  readonly count = null;
  readonly total = null;
  /** The bowl that the player eats from, for whoever shows it. */
  readonly meal: Feast;
  readonly #purse: Pick<Purse, 'money' | 'spend'>;
  readonly #exchange: Exchange;
  readonly #emit: OnPastime;
  readonly #stools: FeastSpot[] = [];
  #stall: TofuStall | null = null;
  #paying = false;
  /** Paid for, and not eaten yet: whoever had to run finds their bowl waiting for them. */
  #paid = false;
  #line: 'call' | 'eaten' | 'poor' = 'call';
  #told = 0;

  constructor(purse: Pick<Purse, 'money' | 'spend'>, exchange: Exchange, emit: OnPastime) {
    [this.#purse, this.#exchange, this.#emit] = [purse, exchange, emit];
    this.meal = new Feast(this.#stools, emit, undefined, undefined, BOWL);
  }

  /** She has put down her pole, and calls. */
  open(stall: TofuStall): void {
    this.#stall = stall;
    this.#stools.splice(0, this.#stools.length, stall.stool);
    [this.#line, this.#told] = ['call', CONFIG.said];
  }

  close(): void {
    this.reset();
    this.#stall = null;
    this.#stools.length = 0;
  }

  /** Whether the player pays, or eats. */
  get active(): boolean {
    return this.#paying || this.meal.active;
  }

  get attended(): boolean {
    return this.#told > 0;
  }

  get carries(): 'standing' | 'dining' | null {
    return this.#paying ? 'standing' : this.meal.carries;
  }

  get action(): PastimeAction | null {
    if (this.#paying) return null;
    if (!this.meal.active) return this.#paid ? 'spoon' : 'buyTofu';
    // One bowl is what one has paid for.
    return this.meal.phase === 'eating' ? 'spoon' : null;
  }

  get amount(): number | null {
    return this.active || this.#paid ? null : CONFIG.price;
  }

  get line(): string {
    if (this.#paying) return 'wait';
    if (!this.meal.active) return this.#line;
    if (this.meal.phase === 'full') return 'eaten';
    return this.meal.phase === 'eating' ? 'eat' : 'wait';
  }

  get gauge(): number | null {
    return this.meal.phase === 'eating' ? this.meal.gauge : null;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || !this.#stall) return Infinity;
    const distance = away(player, this.#stall);
    return distance <= CONFIG.reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    if (this.meal.active) {
      if (this.meal.phase === 'eating') this.meal.interact(player);
      return;
    }
    const stall = this.#stall;
    if (this.#paying || !stall || this.#exchange.open) return;
    if (this.#paid) {
      this.#eat(player);
      return;
    }
    const { price } = CONFIG;
    if (this.#purse.money < price) {
      [this.#line, this.#told] = ['poor', CONFIG.said];
      this.#emit('ask', this.id);
      return;
    }
    this.#paying = true;
    this.#told = 0;
    const taken = (): void => {
      this.#paid = this.#purse.spend(price);
      this.#emit('coins', this.id);
    };
    this.#exchange.begin(
      this,
      player,
      stall,
      [{ goods: 'notes', amount: price, from: 'player', pause: PACE.count, taken }],
      { dealer: stall.seller, place: stall.counter },
    );
  }

  update(dt: number, player: Performer, steering: Steering): void {
    this.#told = Math.max(this.#told - dt, 0);
    if (this.#paying) {
      this.#exchange.step(dt, player, steering);
      if (this.#exchange.isFor(this)) return;
      this.#paying = false;
      const walksOff = Math.hypot(steering.moveX, steering.moveY) > SEAT_CONFIG.push;
      if (this.#paid && !walksOff) this.#eat(player);
      return;
    }
    const { active } = this.meal;
    this.meal.update(dt, player, steering);
    if (active && !this.meal.active) [this.#line, this.#told] = ['eaten', CONFIG.said / 2];
  }

  /** With a dog after them nobody pays; and what has been paid for is kept. */
  leave(): void {
    if (this.#paying) this.#exchange.drop();
    this.#paying = false;
    this.meal.leave();
  }

  reset(): void {
    if (this.#paying) this.#exchange.drop();
    this.#paying = false;
    this.meal.reset();
    this.#paid = false;
    this.#told = 0;
  }

  #eat(player: Performer): void {
    this.#told = 0;
    this.meal.interact(player);
    this.#paid = !this.meal.active;
  }
}
