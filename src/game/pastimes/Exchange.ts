import { MathUtils } from 'three';
import type { Gift } from '../../data/feast';
import { EXCHANGE_CONFIG as CONFIG } from '../../data/work';
import { restingArms, type Arms } from '../entities/Figure/dealPoses';
import type { Spot } from '../navigation/Spot';
import { away, type Performer, type Steering } from './Pastime';
import { Seat, type SeatPlace } from './Seat';

/**
 * What goes from hand to hand; `notes` is money, `greens` a flat basket from the garden, and `lixi`
 * a red envelope.
 */
export type Goods =
  | ('notes' | 'lixi' | 'creel' | 'greens' | 'basket' | 'parcel' | 'dented' | 'ring')
  /** What somebody has lost: their hat, or so many oranges. */
  | ('hat' | 'oranges')
  /** A bamboo cage, with whoever sits in it; and the rope of a pig. */
  | ('cage' | 'rope')
  | Gift;

/** Somebody to do business with: a `Folk` or a `Villager` is one. */
export interface Dealer {
  /** Where they are when nobody is there, and which way they face then. */
  readonly post: Spot & { readonly yaw: number };
  /** Whether they sell something: one steps up to their table or mat, not to them. */
  readonly sells: boolean;
  /** For this step: they turn to whoever is there, and their arms do this. */
  deal(arms: Readonly<Arms>): void;
}

/** One thing that is handed over. */
export interface Handing {
  readonly goods: Goods;
  /**
   * How much money it is, in đồng; how full a basket is, from 0 to 1; how many oranges; or who sits
   * in a cage, as `cageCode` has it.
   */
  readonly amount?: number;
  readonly from: 'player' | 'dealer';
  /** For so many seconds it is counted or weighed before it is held out. */
  readonly pause?: number;
  /** It is in the other one's hands now. */
  readonly taken?: () => void;
}

/** The bicycle, for whoever comes riding: they get off to trade, and on again. */
export interface Saddle {
  readonly riding: boolean;
  readonly bicycle: { readonly position: Spot } | null;
  dismount(): void;
  mount(): boolean;
}

export interface ExchangeOptions {
  /** Who trades at a spot; null for nobody. */
  readonly dealerAt: (spot: Spot) => Dealer | null;
  /** Whether whoever trades at a spot has gone out. Nobody ever does if left out. */
  readonly isOut?: (spot: Spot) => boolean;
  /** Height of the ground. */
  readonly floorAt: (x: number, z: number) => number;
  readonly saddle: Saddle | null;
}

/** Who is met, and where, if that is known already. */
export interface Meeting {
  readonly dealer: Dealer;
  readonly place: SeatPlace;
}

/** What is on its way from hand to hand, and how far each part of that has got, 0 to 1. */
export interface Passing {
  goods: Goods;
  amount: number;
  from: Handing['from'];
  /** Brought up into the giver's hands, into the other's, and put away there. */
  lift: number;
  given: number;
  stow: number;
}

const { smoothstep } = MathUtils;
const REST = restingArms();
const NO_HANDINGS: readonly Handing[] = [];

/**
 * Buying and selling as it is done: one steps up to somebody, and things go from hand to hand,
 * one after the other, each held out by one of them and taken by the other. Whatever has begun is
 * settled: whoever walks off in the middle of it, or is chased away, has got what is theirs, and
 * given what is not. One deal at a time, for all pastimes; whose it is they are told by `isFor`.
 */
export class Exchange {
  /** What the arms of the player and of whoever they deal with do. */
  readonly mine = restingArms();
  readonly theirs = restingArms();
  readonly #options: ExchangeOptions;
  readonly #seat = new Seat();
  readonly #passing: Passing = {
    goods: 'notes',
    amount: 0,
    from: 'player',
    lift: 0,
    given: 0,
    stow: 0,
  };
  #owner: object | null = null;
  #dealer: Dealer | null = null;
  #place: SeatPlace | null = null;
  #handings = NO_HANDINGS;
  #next = 0;
  #time = 0;
  #taken = false;
  /** Whether they stay there with nothing to hand over: to look at what there is. */
  #lingers = false;
  /** What is held up for the player to look at. */
  #offer: Goods | null = null;
  #rode = false;
  /** Done: on their way back to the bicycle. */
  #returning = false;

  constructor(options: ExchangeOptions) {
    this.#options = options;
  }

  /** Whether the player stands at somebody's counter. */
  get open(): boolean {
    return this.#owner !== null;
  }

  isFor(owner: object): boolean {
    return this.#owner === owner;
  }

  /** Whether something is being handed over, or about to be, or they are going back from it. */
  get busy(): boolean {
    return this.#returning || this.#next < this.#handings.length;
  }

  get dealer(): Dealer | null {
    return this.#dealer;
  }

  /** Where the player stands for it, and which way they face. */
  get place(): SeatPlace | null {
    return this.#place;
  }

  get offer(): Goods | null {
    return this.busy ? null : this.#offer;
  }

  /** What is on its way now; null with nothing. */
  get passing(): Readonly<Passing> | null {
    return this.busy && !this.#returning && this.#seat.settled ? this.#passing : null;
  }

  /** Whether one of these is a part of the deal: then it is nowhere else to be seen. */
  involves(...goods: readonly Goods[]): boolean {
    return this.#handings.some((handing) => goods.includes(handing.goods));
  }

  /** Whether there is nobody at a spot to trade with for now. */
  isDeserted(spot: Spot): boolean {
    return this.#options.isOut?.(spot) ?? false;
  }

  /**
   * Steps up to whoever trades at a spot, or to somebody whom they have met already, and hands
   * these over, one after the other.
   */
  begin(
    owner: object,
    player: Performer,
    spot: Spot,
    handings: readonly Handing[],
    met?: Meeting,
  ): void {
    if (this.open) return;
    const { saddle, dealerAt } = this.#options;
    this.#rode = saddle?.riding === true;
    if (this.#rode) saddle?.dismount();
    this.#owner = owner;
    this.#dealer = met?.dealer ?? dealerAt(spot);
    this.#place = met?.place ?? this.#placeAt(spot, player);
    this.#seat.take(player, this.#place);
    this.#lingers = false;
    this.#offer = null;
    this.#start(handings);
  }

  /** Steps up to somebody to see what they have. */
  browse(owner: object, player: Performer, spot: Spot, offer: Goods): void {
    this.begin(owner, player, spot, NO_HANDINGS);
    if (!this.isFor(owner)) return;
    this.#lingers = true;
    this.#offer = offer;
  }

  /** Another one is held up. */
  show(offer: Goods): void {
    this.#offer = offer;
  }

  /** Agreed: these are handed over, and that is it; or `again`, another one, is held up after it. */
  settleFor(handings: readonly Handing[], again: Goods | null = null): void {
    this.#lingers = again !== null;
    if (again) this.#offer = again;
    this.#start(handings);
  }

  /** One step, for whoever began it. */
  step(dt: number, player: Performer, steering: Steering): void {
    if (!this.open) return;
    if (!this.#seat.hold(dt, player, steering)) {
      this.leave();
      return;
    }
    if (this.#returning) {
      if (!this.#seat.settled) return;
      this.leave();
      this.#options.saddle?.mount();
      return;
    }
    if (this.#seat.settled) this.#pass(dt);
    this.#dealer?.deal(this.theirs);
    if (this.busy || this.#lingers) return;
    if (!this.#rode || !this.#goBack(player)) this.leave();
  }

  /** Broken off: whatever was still to be handed over is, at once. */
  leave(): void {
    if (!this.open) return;
    const rest = this.#handings.slice(this.#next);
    const taken = this.#taken;
    this.drop();
    rest.forEach((handing, index) => {
      if (index > 0 || !taken) handing.taken?.();
    });
  }

  /** Forgotten, as if there had never been a deal. */
  drop(): void {
    this.#owner = null;
    this.#dealer = null;
    this.#place = null;
    this.#offer = null;
    this.#returning = false;
    this.#start(NO_HANDINGS);
    this.#seat.leave();
  }

  /** Sets out for the bicycle they came on. Returns whether there is one. */
  #goBack(player: Performer): boolean {
    const { saddle, floorAt } = this.#options;
    const bicycle = saddle?.bicycle?.position;
    if (!bicycle) return false;
    const { x, z } = player.position;
    const distance = Math.max(away(player.position, bicycle), 1e-3);
    // Up to it, not into it.
    const share = Math.min(CONFIG.clear / distance, 1);
    const [toX, toZ] = [bicycle.x + (x - bicycle.x) * share, bicycle.z + (z - bicycle.z) * share];
    const yaw = Math.atan2(x - bicycle.x, z - bicycle.z);
    this.#dealer = null;
    this.#place = null;
    this.#returning = true;
    this.#seat.take(player, {
      ...{ x: toX, z: toZ, yaw, floor: floorAt(toX, toZ) },
      ...{ height: 0, standing: true },
    });
    return true;
  }

  #start(handings: readonly Handing[]): void {
    this.#handings = handings;
    this.#next = 0;
    this.#time = 0;
    this.#taken = false;
    this.#pose();
  }

  #pass(dt: number): void {
    const handing = this.#handings[this.#next];
    if (handing) {
      this.#time += dt;
      const { lift, reach, pass, draw, stow } = CONFIG;
      const over = lift + (handing.pause ?? 0) + reach + pass;
      if (!this.#taken && this.#time >= over) {
        this.#taken = true;
        handing.taken?.();
      }
      if (this.#time >= over + draw + stow) {
        this.#next += 1;
        this.#time = 0;
        this.#taken = false;
      }
    }
    this.#pose();
  }

  /** Works out what everybody's arms do, and where the thing is. */
  #pose(): void {
    const { mine, theirs } = this;
    Object.assign(mine, REST);
    Object.assign(theirs, REST);
    const handing = this.#handings[this.#next];
    if (!handing) {
      // Held up, and a little out, for the player to look at.
      if (this.#offer) [theirs.hold, theirs.reach] = [1, 0.4];
      return;
    }
    const { lift, reach, pass, draw, stow } = CONFIG;
    const pause = handing.pause ?? 0;
    const at = this.#time;
    const out = lift + pause;
    const there = out + reach;
    const over = there + pass;
    const back = over + draw;
    const [giver, taker] = handing.from === 'player' ? [mine, theirs] : [theirs, mine];
    const returned = smoothstep(at, over, back);
    giver.hold = smoothstep(at, 0, lift) * (1 - returned);
    giver.reach = smoothstep(at, out, there) * (1 - returned);
    if (pause > 0)
      giver.busy = smoothstep(at, lift, lift + 0.15) * (1 - smoothstep(at, out - 0.15, out));
    giver.beat = at;
    taker.reach = smoothstep(at, out + 0.04, there) * (1 - returned);
    taker.hold = Math.max(taker.reach, returned) * (1 - smoothstep(at, back, back + stow));
    mine.close = theirs.close = handing.goods === 'notes' || handing.goods === 'lixi';
    const passing = this.#passing;
    passing.goods = handing.goods;
    passing.amount = handing.amount ?? 1;
    passing.from = handing.from;
    passing.lift = smoothstep(at, 0, lift);
    passing.given = smoothstep(at, there, over);
    passing.stow = smoothstep(at, back, back + stow);
  }

  /** Where one stands to deal with whoever is there: clear of one's own bicycle. */
  #placeAt(spot: Spot, player: Performer): SeatPlace {
    const { saddle, floorAt } = this.#options;
    const dealer = this.#dealer;
    const bicycle = saddle?.bicycle?.position ?? null;
    let best = spot;
    for (const side of [0, 1, -1]) {
      best = this.#beside(spot, dealer, player.position, side);
      if (!bicycle || away(bicycle, best) >= CONFIG.clear) break;
    }
    const { x, z } = best;
    const yaw = dealer ? Math.atan2(x - dealer.post.x, z - dealer.post.z) : player.facing;
    return { x, z, yaw, floor: floorAt(x, z), height: 0, standing: true };
  }

  /** At a table: in front of it, or so far along it. In the open: that far round somebody. */
  #beside(spot: Spot, dealer: Dealer | null, from: Spot, side: number): Spot {
    if (!dealer) return from;
    const { x, z, yaw } = dealer.post;
    if (dealer.sells) {
      const aside = side * CONFIG.aside;
      return {
        x: spot.x + Math.cos(yaw) * aside,
        z: spot.z - Math.sin(yaw) * aside,
      };
    }
    const towards = Math.atan2(from.x - x, from.z - z) + side;
    return {
      x: x + Math.sin(towards) * CONFIG.apart,
      z: z + Math.cos(towards) * CONFIG.apart,
    };
  }
}
