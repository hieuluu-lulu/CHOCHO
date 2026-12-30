import { FAIR_HOURS } from '../../../data/fair';
import { FAIR_FOLK, FAIR_SELLERS, type FairTreat } from '../../../data/fairFolk';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import type { Stand } from '../group/Stand';
import type { Walker } from '../group/Walker';
import type { FairAct } from './fairActs';

/** What is sold at a stall, by its number. */
const goodsOf = (index: number): FairTreat | undefined =>
  FAIR_SELLERS[index % FAIR_SELLERS.length]?.sells;

/** What a walker of the crowd is up to besides standing and walking. */
export type FairMood = 'minds' | 'buys' | 'gives';
export type FairWalker = Walker<FairMood>;

export interface FairErrandSources {
  readonly world: CollisionWorld;
  /** Those at the stalls, and those who may go there: both in an order of their own. */
  readonly sellers: readonly FairWalker[];
  readonly buyers: readonly FairWalker[];
  /** Whether somebody is at their place, with nothing else to do, and with a hand free. */
  readonly isFree: (walker: FairWalker) => boolean;
  /** Whether somebody has a child with them, which gets what has been bought. */
  readonly hasChild: (walker: FairWalker) => boolean;
  /** The way from one spot of the ground to another. */
  readonly lead: (from: Spot, to: Spot) => readonly Spot[];
  /** They have it in their hand now; `child` if it has been handed down. */
  readonly onHanded: (walker: FairWalker, what: FairTreat, to: 'self' | 'child') => void;
}

const { errand: ERRAND, trade: TRADE, counter: COUNTER, gives: GIVES } = FAIR_FOLK;
/** Whoever stands before a stall needs this much room, from here up. */
const ROOM = { radius: 0.22, from: 0.35, to: 1.5 } as const;

/**
 * Every now and then somebody of those who look on goes to a stall: they point at what they would
 * like, it is taken off the table and handed over, a note goes back across, and they walk back to
 * their place with it. One of them at a time.
 */
export class FairErrand {
  readonly #sources: FairErrandSources;
  /** Where one stands to buy something, by the number of the seller; null where there is no room. */
  #counters: readonly (Stand | null)[] | null = null;
  /** How many turns have come up this evening. */
  #turn = 0;
  buyer: FairWalker | null = null;
  seller: FairWalker | null = null;
  /** What they are here for, and whether they have got it. */
  #wish: FairTreat = 'cracker';
  #handed = false;

  constructor(sources: FairErrandSources) {
    this.#sources = sources;
  }

  /** What time it is for the fair; `on` while anybody may still set out. */
  step(time: number, on: boolean): void {
    const turn = Math.floor((time - FAIR_HOURS.open[0] - ERRAND.first) / ERRAND.every);
    const { buyer } = this;
    if (buyer) {
      this.#goOn(buyer);
      this.#turn = turn;
      return;
    }
    const begins = turn > this.#turn && turn >= 0;
    this.#turn = turn;
    if (on && begins && time < FAIR_HOURS.open[1] - ERRAND.last) this.#begin(turn);
  }

  /** Whether the two of them are at it over the counter, and since when; null if not. */
  get trading(): number | null {
    return this.buyer?.mood === 'buys' ? this.buyer.since : null;
  }

  /** What is in the hand of whoever sells it, on its way over the counter; null for nothing. */
  get offered(): FairTreat | null {
    const at = this.trading;
    return at !== null && at >= TRADE.asks + 0.6 && !this.#handed ? this.#wish : null;
  }

  /** How far the note has got from one to the other, from 0 to 1; null while there is none. */
  get note(): number | null {
    const at = this.trading;
    if (at === null || at < TRADE.hands + 0.25 || at > TRADE.pays + 0.25) return null;
    return Math.min(Math.max((at - TRADE.hands - 0.6) / 0.3, 0), 1);
  }

  /** What somebody does for it just now; null if it is none of their business. */
  actOf(walker: FairWalker): FairAct | null {
    const { buyer, seller } = this;
    const at = this.trading;
    if (walker === buyer) {
      if (at === null) return buyer.mood === 'gives' ? 'gives' : null;
      if (at < TRADE.picks) return 'asks';
      return at < TRADE.hands ? 'gets' : at < TRADE.pays ? 'pays' : 'thanks';
    }
    if (walker !== seller || at === null) return null;
    if (at < TRADE.asks) return 'shows';
    if (at < TRADE.picks) return 'picks';
    return at < TRADE.hands ? 'hands' : at < TRADE.pays ? 'cashes' : 'thanks';
  }

  /** For how long they have been doing that. */
  sinceOf(walker: FairWalker): number {
    const at = this.trading;
    if (at === null) return walker.since;
    const begins: Partial<Record<FairAct, number>> = {
      ...{ picks: TRADE.asks, hands: TRADE.picks, gets: TRADE.picks },
      ...{ cashes: TRADE.hands, pays: TRADE.hands, thanks: TRADE.pays },
    };
    return at - (begins[this.actOf(walker) ?? 'asks'] ?? 0);
  }

  /** One of the two has gone, or there is no fair any more. */
  cancel(): void {
    const { buyer } = this;
    [this.buyer, this.seller, this.#handed] = [null, null, false];
    if (buyer && buyer.mood !== 'idle') buyer.put(buyer.home, 'idle');
  }

  #begin(turn: number): void {
    const { sellers, buyers, isFree, hasChild } = this.#sources;
    const buyer = buyers[turn % Math.max(buyers.length, 1)];
    if (!buyer || !isFree(buyer)) return;
    this.#wish = hasChild(buyer) ? 'pinwheel' : 'cracker';
    const seller = sellers.find((_, index) => goodsOf(index) === this.#wish) ?? sellers[0];
    if (!seller || !isFree(seller) || !this.#counterOf(seller)) return;
    [this.buyer, this.seller, this.#handed] = [buyer, seller, false];
    buyer.stay('minds');
  }

  #goOn(buyer: FairWalker): void {
    const { seller } = this;
    const { hasChild, onHanded, lead } = this.#sources;
    const { mood, since, home, body } = buyer;
    const counter = seller && this.#counterOf(seller);
    if (!counter) {
      this.cancel();
      return;
    }
    // A moment later than they have made up their mind: by now nobody is in their own way.
    if (mood === 'minds' && since > ERRAND.minds)
      buyer.go(lead(body, counter), counter, 'buys', ERRAND.pace);
    else if (mood === 'buys') {
      if (!this.#handed && since > TRADE.hands - 0.35) {
        this.#handed = true;
        onHanded(buyer, this.#wish, 'self');
      }
      if (since > TRADE.thanks)
        buyer.go(lead(body, home), home, hasChild(buyer) ? 'gives' : 'idle', ERRAND.pace);
    } else if (mood === 'gives' && since > GIVES) {
      onHanded(buyer, this.#wish, 'child');
      buyer.put(home, 'idle');
      [this.buyer, this.seller] = [null, null];
    } else if (mood === 'idle') [this.buyer, this.seller] = [null, null];
  }

  /** The nearest spot before a stall at which there is room for somebody. */
  #counterOf(seller: FairWalker): Stand | null {
    const { sellers, world } = this.#sources;
    this.#counters ??= sellers.map(({ home: { x, z, yaw } }) => {
      for (const near of COUNTER.near)
        for (const aside of COUNTER.aside) {
          const [ahead, side] = [Math.sin(yaw), Math.cos(yaw)];
          const spot = { x: x - ahead * near + side * aside, z: z - side * near - ahead * aside };
          const { radius, from, to } = ROOM;
          const floor = world.terrainHeight(spot.x, spot.z);
          if (!world.isCircleFree(spot.x, spot.z, radius, floor + from, floor + to)) continue;
          return { ...spot, yaw: Math.atan2(spot.x - x, spot.z - z) };
        }
      return null;
    });
    return this.#counters[sellers.indexOf(seller)] ?? null;
  }
}
