import type { PastimeAction } from '../../data/pastimes';
import { DELIVERY_CONFIG as CONFIG, EXCHANGE_CONFIG as PACE } from '../../data/work';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Exchange, Handing } from './Exchange';
import {
  away,
  type Earner,
  type OnPastime,
  type Pastime,
  type Performer,
  type Steering,
} from './Pastime';

/** Somebody who waits for a parcel; the UI has a name for them. */
export interface Customer extends Spot {
  readonly id: string;
}

export interface DeliveryPlaces {
  /** Where the parcels are handed out. */
  readonly depot: Spot;
  readonly customers: readonly Customer[];
}

/**
 * Giao hàng: a parcel is taken on one's back at the depot by the village gate, to somebody
 * somewhere in the village, on foot or by bicycle. It is handed over with both hands, as one
 * does, and paid by the way it has come. Whoever is there in time gets something on top, unless a
 * dog has been at the box; nobody is ever sent away.
 */
export class Delivery implements Pastime {
  readonly id = 'delivery';
  readonly total = null;
  readonly gauge = null;
  readonly #places: DeliveryPlaces;
  readonly #random: () => number;
  readonly #earner: Earner;
  /** Whether the player already has something else on their back. */
  readonly #isLaden: () => boolean;
  readonly #exchange: Exchange;
  readonly #emit: OnPastime;
  #customer: Customer | null = null;
  #last: Customer | null = null;
  #left = 0;
  #dented = false;
  /** What has just been told, and for how much longer. */
  #notice: 'late' | 'dented' | 'tipped' | 'paid' | null = null;
  #timer = 0;
  #near: 'depot' | 'customer' | null = null;
  /** Whether they have set out with it: before that nobody wants it back. */
  #underway = false;

  constructor(
    places: DeliveryPlaces,
    random: () => number,
    earner: Earner,
    isLaden: () => boolean,
    exchange: Exchange,
    emit: OnPastime,
  ) {
    this.#places = places;
    this.#random = random;
    this.#earner = earner;
    this.#isLaden = isLaden;
    this.#exchange = exchange;
    this.#emit = emit;
    this.resume();
  }

  /** Goes on from what is remembered: a parcel for somebody, or none. Its time begins anew. */
  resume(): void {
    const { parcelFor, dented } = this.#earner.jobs;
    const customer = this.#places.customers.find(({ id }) => id === parcelFor) ?? null;
    this.#customer = customer;
    this.#last = customer;
    this.#left = customer ? this.#timeFor(customer) : 0;
    this.#dented = customer !== null && dented;
    this.#underway = true;
    this.#timer = 0;
  }

  get active(): boolean {
    return this.#exchange.isFor(this);
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  /** For whom the parcel on the player's back is; null with none. */
  get customer(): Customer | null {
    return this.#customer;
  }

  get depot(): Spot {
    return this.#places.depot;
  }

  /** Whether the box has lost its shape. */
  get dented(): boolean {
    return this.#dented;
  }

  get attended(): boolean {
    return this.#customer !== null || this.#timer > 0;
  }

  get line(): string {
    const told = this.#timer > 0 ? this.#notice : null;
    return told ?? (this.active ? 'deal' : (this.#customer?.id ?? 'paid'));
  }

  /** How many seconds there are left for something on top; null once there is none to be had. */
  get count(): number | null {
    return this.#customer && !this.active && this.#isPrompt ? Math.ceil(this.#left) : null;
  }

  get action(): PastimeAction | null {
    if (this.active) return null;
    if (this.#near === 'customer') return 'deliver';
    return this.#customer ? 'giveBack' : 'collect';
  }

  get target(): string {
    return this.#customer?.id ?? 'parcel';
  }

  /** What handing it over brings in, as things stand. */
  get amount(): number | null {
    if (this.#near !== 'customer' || !this.#customer || this.active) return null;
    const pay = this.#payFor(this.#customer);
    return this.#isPrompt ? pay + this.#tipOn(pay) : pay;
  }

  /** Also from the saddle: one gets off for it. Nobody else has a say meanwhile. */
  distanceFrom(player: Point3): number {
    this.#near = null;
    const customer = this.#customer;
    // Nobody puts a parcel down in front of an empty house: it waits until they are back.
    const isHome = customer !== null && !this.#exchange.isDeserted(customer);
    if (isHome && away(player, customer) <= CONFIG.reach) {
      this.#near = 'customer';
      return 0;
    }
    const distance = away(player, this.#places.depot);
    const free = this.#customer ? this.#underway : !this.#isLaden();
    const open = !this.#exchange.isDeserted(this.#places.depot);
    if (distance > CONFIG.reach || !free || !open) return Infinity;
    this.#near = 'depot';
    return distance;
  }

  interact(player: Performer): void {
    if (this.active) return;
    if (this.#near === 'customer') this.#handOver(player);
    else if (this.#customer) this.#giveBack(player);
    else this.#collect(player);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    if (this.active) {
      this.#exchange.step(dt, player, steering);
      return;
    }
    this.#timer = Math.max(this.#timer - dt, 0);
    if (!this.#customer) return;
    this.#underway ||= away(player.position, this.#places.depot) > CONFIG.reach + 1.5;
    if (this.#left === 0) return;
    this.#left = Math.max(this.#left - dt, 0);
    if (this.#left === 0 && !this.#dented) this.#tell('late', CONFIG.notice);
  }

  /** A dog has had the player by the shorts, and the box did not come out of it any better. */
  dent(): void {
    if (!this.#customer || this.#dented) return;
    this.#dented = true;
    this.#earner.note({ dented: true });
    this.#tell('dented', CONFIG.notice);
  }

  leave(): void {
    if (this.active) this.#exchange.leave();
  }

  /** Wherever the player is put, the parcel is on their back, and its time goes on. */
  reset(): void {
    this.leave();
    this.#near = null;
  }

  get #isPrompt(): boolean {
    return this.#left > 0 && !this.#dented;
  }

  #collect(player: Performer): void {
    const { customers } = this.#places;
    const others = customers.filter(
      (customer) => customer !== this.#last && !this.#exchange.isDeserted(customer),
    );
    const next = others[Math.floor(this.#random() * others.length)] ?? customers[0];
    if (!next) return;
    this.#timer = 0;
    this.#exchange.begin(this, player, this.#places.depot, [
      {
        goods: 'parcel',
        from: 'dealer',
        taken: () => {
          this.#customer = next;
          this.#last = next;
          this.#left = this.#timeFor(next);
          this.#dented = false;
          this.#underway = false;
          this.#earner.note({ parcelFor: next.id, dented: false });
          this.#emit('take', this.id);
        },
      },
    ]);
  }

  #handOver(player: Performer): void {
    const { amount } = this;
    const customer = this.#customer;
    if (amount === null || !customer) return;
    const notice = this.#isPrompt ? 'tipped' : 'paid';
    this.#timer = 0;
    this.#exchange.begin(this, player, customer, [
      this.#parcelOff(),
      {
        goods: 'notes',
        amount,
        from: 'dealer',
        pause: PACE.count,
        taken: () => {
          this.#tell(notice, CONFIG.thanks);
          this.#earner.earn('delivery', amount);
          this.#emit('coins', this.id);
          this.#emit('done', this.id);
        },
      },
    ]);
  }

  /** Somebody else will have to take it. */
  #giveBack(player: Performer): void {
    this.#timer = 0;
    this.#exchange.begin(this, player, this.#places.depot, [
      this.#parcelOff(() => {
        this.#earner.note({ parcelFor: '', dented: false });
      }),
    ]);
  }

  /** Off their back it is still theirs to be paid for, or `given` back. */
  #parcelOff(given?: () => void): Handing {
    return {
      goods: this.#dented ? 'dented' : 'parcel',
      from: 'player',
      taken: () => {
        this.#customer = null;
        given?.();
        this.#emit('take', this.id);
      },
    };
  }

  #tell(notice: 'late' | 'dented' | 'tipped' | 'paid', time: number): void {
    this.#notice = notice;
    this.#timer = time;
  }

  #timeFor(customer: Customer): number {
    return CONFIG.time.start + CONFIG.time.perMeter * away(this.#places.depot, customer);
  }

  #payFor(customer: Customer): number {
    const { least, perMeter } = CONFIG.pay;
    return rounded(least + perMeter * away(this.#places.depot, customer));
  }

  #tipOn(pay: number): number {
    return rounded(pay * CONFIG.tip);
  }
}

/** Nobody in the village has smaller change. */
function rounded(amount: number): number {
  const { step } = CONFIG.pay;
  return Math.round(amount / step) * step;
}
