import { Vector3 } from 'three';
import type { PastimeAction } from '../../data/pastimes';
import { EXCHANGE_CONFIG as PACE, TEA_PICKING_CONFIG as CONFIG } from '../../data/work';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Exchange } from './Exchange';
import {
  away,
  type Earner,
  type OnPastime,
  type Pastime,
  type Performer,
  type Steering,
} from './Pastime';

/** Where tea is picked, and where it is weighed. */
export interface TeaPlaces {
  /** Where one stands in front of the scales. */
  readonly stand: Spot;
  /** Where the nearest hedges are, for whoever has an empty basket. */
  readonly hedges: Spot;
  /** The height of the hedge at a spot; null where none grows. */
  readonly hedgeAt: (x: number, z: number) => number | null;
}

/** Where a handful was plucked, and for how much longer nothing has grown back there. */
interface Patch {
  readonly x: number;
  readonly z: number;
  left: number;
}

/**
 * Hái chè: at the foot of the hill one is handed a basket for one's back, fills it from the hedges
 * by the handful, never twice from the same place, and hands it in to be weighed and paid for.
 * Whoever wanders off with it has done that on the way.
 */
export class TeaPicking implements Pastime {
  readonly id = 'tea';
  readonly target = 'tea';
  readonly total = CONFIG.handfuls;
  /** Where the next handful is plucked, or the last one was. */
  readonly spot = new Vector3();
  readonly #places: TeaPlaces;
  readonly #earner: Earner;
  /** Whether the player already has something else on their back. */
  readonly #isLaden: () => boolean;
  readonly #exchange: Exchange;
  readonly #emit: OnPastime;
  readonly #bare: Patch[] = [];
  #shouldered = false;
  #count = 0;
  #rest = 0;
  #thanks = 0;
  /** Among the hedges: whether there is something to pluck within arm's length, or only was. */
  #leaves: 'none' | 'fresh' | 'bare' = 'none';
  #near: 'stand' | 'hedge' | null = null;
  /** Whether what is handed in has something in it. */
  #weighs = false;

  constructor(
    places: TeaPlaces,
    earner: Earner,
    isLaden: () => boolean,
    exchange: Exchange,
    emit: OnPastime,
  ) {
    this.#places = places;
    this.#earner = earner;
    this.#isLaden = isLaden;
    this.#exchange = exchange;
    this.#emit = emit;
    this.resume();
  }

  /** Goes on from what is remembered: a basket with so much in it, or none. */
  resume(): void {
    const { tea } = this.#earner.jobs;
    this.#shouldered = tea !== null;
    this.#count = Math.min(tea ?? 0, CONFIG.handfuls);
    this.#thanks = 0;
    this.#bare.length = 0;
    this.#leaves = 'none';
  }

  get active(): boolean {
    return this.#exchange.isFor(this);
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  /** How full the basket on the player's back is, 0 to 1; null with none. */
  get load(): number | null {
    return this.#shouldered ? this.gauge : null;
  }

  get full(): boolean {
    return this.#shouldered && this.#count >= CONFIG.handfuls;
  }

  get stand(): Spot {
    return this.#places.stand;
  }

  get hedges(): Spot {
    return this.#places.hedges;
  }

  get attended(): boolean {
    return this.#shouldered || this.#thanks > 0;
  }

  get count(): number | null {
    return this.#shouldered ? this.#count : null;
  }

  get gauge(): number {
    return this.#count / CONFIG.handfuls;
  }

  get line(): string {
    if (this.active) return this.#thanks > 0 ? 'paid' : this.#weighs ? 'weigh' : 'deal';
    if (!this.#shouldered) return 'paid';
    if (this.full) return 'full';
    if (this.#leaves === 'bare') return 'bare';
    return this.#count === 0 ? 'start' : 'pick';
  }

  get action(): PastimeAction | null {
    if (this.active) return null;
    if (this.#near === 'hedge') return 'pluck';
    if (!this.#shouldered) return 'shoulder';
    return this.#count > 0 ? 'weigh' : 'unshoulder';
  }

  /** What the leaves in the basket are worth, where they are weighed. */
  get amount(): number | null {
    return this.action === 'weigh' ? this.#count * CONFIG.pay : null;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#near = null;
    if (riding) return Infinity;
    const distance = away(player, this.#places.stand);
    const open = !this.#isLaden() && !this.#exchange.isDeserted(this.#places.stand);
    if (distance <= CONFIG.reach && open) {
      this.#near = 'stand';
      return distance;
    }
    if (!this.#shouldered || this.full || this.#leaves !== 'fresh') return Infinity;
    this.#near = 'hedge';
    return CONFIG.arms[0];
  }

  interact(player: Performer): void {
    if (this.#near === 'hedge') this.#pluck(player);
    else if (!this.active) this.#deal(player);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    if (this.active) {
      this.#exchange.step(dt, player, steering);
      return;
    }
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#thanks = Math.max(this.#thanks - dt, 0);
    for (const patch of this.#bare) patch.left -= dt;
    // The oldest is the first to grow back.
    while (this.#bare[0] && this.#bare[0].left <= 0) this.#bare.shift();
    if (!this.#shouldered) return;
    this.#look(player);
    if (away(player.position, this.#places.stand) <= CONFIG.leave) return;
    const { pay, full } = this.#hand();
    this.#paid(pay, full);
  }

  leave(): void {
    if (this.active) this.#exchange.leave();
  }

  /** Wherever the player is put, the basket is on their back. */
  reset(): void {
    this.leave();
    this.#near = null;
    this.#leaves = 'none';
  }

  /** At the stand: a basket is handed out, or in; one with something in it is weighed. */
  #deal(player: Performer): void {
    const { stand } = this.#places;
    this.#thanks = 0;
    this.#weighs = this.#count > 0;
    if (!this.#shouldered) {
      this.#exchange.begin(this, player, stand, [
        {
          goods: 'basket',
          amount: 0,
          from: 'dealer',
          taken: () => {
            this.#shouldered = true;
            this.#count = 0;
            this.#earner.note({ tea: 0 });
            this.#emit('take', this.id);
          },
        },
      ]);
      return;
    }
    const pay = this.#count * CONFIG.pay;
    const { full } = this;
    this.#exchange.begin(this, player, stand, [
      {
        goods: 'basket',
        amount: this.gauge,
        from: 'player',
        taken: () => {
          this.#hand();
          // One with something in it is theirs until it is paid for.
          if (pay === 0) this.#paid(pay, full);
          this.#emit('take', this.id);
        },
      },
      ...(pay > 0
        ? [
            {
              goods: 'notes',
              amount: pay,
              from: 'dealer',
              pause: PACE.weigh,
              taken: () => {
                this.#paid(pay, full);
              },
            } as const,
          ]
        : []),
    ]);
  }

  /** The basket is off their back. Returns what it was worth, and whether it was full. */
  #hand(): { pay: number; full: boolean } {
    const handed = { pay: this.#count * CONFIG.pay, full: this.full };
    this.#shouldered = false;
    this.#count = 0;
    this.#leaves = 'none';
    return handed;
  }

  #paid(pay: number, full: boolean): void {
    if (pay === 0) {
      this.#earner.note({ tea: null });
      return;
    }
    this.#thanks = CONFIG.thanks;
    this.#earner.earn('tea', pay);
    this.#emit('coins', this.id);
    if (full) this.#emit('done', this.id);
  }

  #pluck(player: Performer): void {
    if (this.#rest > 0 || this.#leaves !== 'fresh') return;
    const { x, z } = this.spot;
    player.face(Math.atan2(player.position.x - x, player.position.z - z));
    this.#rest = CONFIG.rest;
    this.#count += 1;
    this.#earner.note({ tea: this.#count });
    this.#bare.push({ x, z, left: CONFIG.regrow });
    this.#emit('pluck', this.id);
    this.#look(player);
  }

  /** Looks for a hedge within arm's length: straight ahead first, then to either side. */
  #look({ position, facing }: Performer): void {
    this.#leaves = 'none';
    for (const turn of CONFIG.turns) {
      for (const arm of CONFIG.arms) {
        const yaw = facing + turn;
        const [x, z] = [position.x - Math.sin(yaw) * arm, position.z - Math.cos(yaw) * arm];
        const height = this.#places.hedgeAt(x, z);
        if (height === null) continue;
        if (this.#isBare(x, z)) {
          this.#leaves = 'bare';
          continue;
        }
        this.#leaves = 'fresh';
        // While a hand is at one place the next one is not looked at yet.
        if (this.#rest === 0) this.spot.set(x, height, z);
        return;
      }
    }
  }

  #isBare(x: number, z: number): boolean {
    for (const patch of this.#bare)
      if (Math.hypot(patch.x - x, patch.z - z) < CONFIG.patch) return true;
    return false;
  }
}
