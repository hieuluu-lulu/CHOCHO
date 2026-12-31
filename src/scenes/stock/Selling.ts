import { MathUtils } from 'three';
import { cageFrom, type Cage, type StockId } from '../../data/livestock';
import { restingArms, type Arms } from '../../game/entities/Figure/dealPoses';
import type { Dealer, Exchange } from '../../game/pastimes/Exchange';
import type { StockShop } from '../../game/pastimes/stock/StockShop';
import { BREEDER_STALL } from '../../game/world/kit/breederStall';

/** Down to a cage, and up again: so long, in seconds; and at this share of it her hands are there. */
const BEND = { lasts: 0.56, there: 0.5 } as const;
/** So long after the money has begun to go over she puts somebody into the cage: one counts first. */
const PACKS = 0.12;
/** She strokes a pig that she has been given for so many seconds. */
const STROKES = 2.8;

type Place = StockId | 'packs';
/** One time down: to that place, to take somebody out of it, or to let go of whoever she has. */
interface Move {
  readonly to: Place;
  readonly what: 'take' | 'put';
  readonly id: StockId;
}

/** How far round, to her right, one of her cages is. */
function turnTo(to: Place): number {
  const { x, z } = to === 'packs' ? BREEDER_STALL.packs : BREEDER_STALL.pens[to];
  return Math.atan2(x, -z);
}

export interface SellingSources {
  readonly exchange: Pick<Exchange, 'dealer' | 'passing' | 'theirs'>;
  readonly shop: Pick<StockShop, 'active' | 'shown'>;
  /** What sits in the cage that the player has brought along. */
  readonly cage: () => Cage | null;
}

/**
 * What o Lành does with her hands: she bends down to one of her cages, takes somebody out, holds
 * them up, puts them back for somebody else, or into the cage that goes home with the player; and
 * she strokes the pig that she has been given.
 */
export class Selling {
  readonly #sources: SellingSources;
  readonly #arms: Arms = restingArms();
  readonly #moves: Move[] = [];
  #at = 0;
  #held: StockId | null = null;
  /** Whom she had in her hands, or has yet to get, when the player agreed. */
  #sold: StockId | null = null;
  /** The cage beside her foot that the player gets, if one stands there, and who sits in it. */
  #stands = false;
  #pack: Cage | null = null;
  /** Hers now: the cage that somebody has brought her, with whoever sits in it. */
  #given: Cage | null = null;
  /** How long money has been on its way; and how long she still strokes the pig. */
  #paying = 0;
  #strokes = 0;
  #clock = 0;
  #roped = false;
  #dealer: Dealer | null = null;

  constructor(sources: SellingSources) {
    this.#sources = sources;
  }

  /** Whoever she has in both hands; null for nobody. */
  get held(): StockId | null {
    return this.#held;
  }

  /** Whether a cage stands beside her foot, which the player gets; and whoever sits in it. */
  get packs(): boolean {
    return this.#stands;
  }

  get pack(): Cage | null {
    return this.#pack;
  }

  /** The cage with grown ones that she has been given, on the ground beside her. */
  get given(): Cage | null {
    return this.#given;
  }

  /** Nobody looks: the grown ones are where she promised they would go, and all is tidied up. */
  forget(): void {
    this.#given = this.#pack = null;
    this.#stands = false;
  }

  step(dt: number): void {
    const { exchange, shop } = this.#sources;
    this.#clock += dt;
    const { shown, active } = shop;
    const { passing } = exchange;
    if (exchange.dealer && active) this.#dealer = exchange.dealer;
    if (!active) this.#finish();
    else if (shown) this.#show(shown);
    else this.#deal(dt, passing?.goods ?? null, passing?.from ?? null);
    this.#move(dt);
    this.#strokes = Math.max(this.#strokes - dt, 0);
    this.#pose();
  }

  /** The player looks: she has this kind in her hands, or is about to. */
  #show(id: StockId): void {
    this.#paying = 0;
    this.#sold = id;
    // Whoever has brought no cage gets one of hers.
    if (this.#sources.cage() === null) this.#stands = true;
    if (this.#moves.length > 0 || this.#held === id) return;
    if (this.#held) this.#moves.push({ to: this.#held, what: 'put', id: this.#held });
    this.#moves.push({ to: id, what: 'take', id });
  }

  /** Something goes from hand to hand; in between she has both of hers free. */
  #deal(dt: number, goods: string | null, from: string | null): void {
    const { exchange } = this.#sources;
    if (goods === 'rope') this.#roped = true;
    if (goods === 'cage' && from === 'player') {
      // She needs both hands for it: whoever is in them goes back for a moment.
      if (this.#held && this.#moves.length === 0)
        this.#moves.push({ to: this.#held, what: 'put', id: this.#held });
      const { passing } = exchange;
      const cage = passing && passing.stow > 0.98 ? cageFrom(passing.amount) : null;
      if (cage?.grown) this.#given = cage;
      else if (cage) [this.#stands, this.#pack] = [true, cage];
    }
    if (goods === 'cage' && from === 'dealer') {
      this.#stands = false;
      this.#pack = this.#sold = null;
      return;
    }
    if (goods !== 'notes' || from !== 'player' || !this.#sold) return;
    this.#paying += dt;
    if (this.#paying < PACKS || this.#moves.length > 0) return;
    const id = this.#sold;
    this.#sold = null;
    if (!this.#held) this.#moves.push({ to: id, what: 'take', id });
    this.#moves.push({ to: 'packs', what: 'put', id });
  }

  /** The player has gone, with or without somebody in their cage. */
  #finish(): void {
    if (this.#roped) [this.#roped, this.#strokes] = [false, STROKES];
    this.#sold = null;
    this.#paying = 0;
    if (this.#moves.length > 0) return;
    if (this.#held) this.#moves.push({ to: this.#held, what: 'put', id: this.#held });
    else if (this.#pack) this.#moves.push({ to: 'packs', what: 'take', id: this.#pack.id });
  }

  #move(dt: number): void {
    const [move] = this.#moves;
    if (!move) return;
    const before = this.#at;
    this.#at += dt / BEND.lasts;
    if (before < BEND.there && this.#at >= BEND.there) {
      const takes = move.what === 'take';
      this.#held = takes ? move.id : null;
      if (move.to === 'packs') this.#put(move.id, takes ? -1 : 1);
    }
    if (this.#at < 1) return;
    this.#at = 0;
    this.#moves.shift();
  }

  /** One more in the cage at her foot, or one less. */
  #put(id: StockId, more: number): void {
    const count = (this.#pack?.count ?? 0) + more;
    this.#pack = count > 0 ? { id, grown: false, count } : null;
  }

  /** What the deal has her arms do, and what she does besides. */
  #pose(): void {
    const { exchange, shop } = this.#sources;
    const [move] = this.#moves;
    const busy = move !== undefined || this.#strokes > 0 || this.#held !== null;
    if (!this.#dealer || !busy) return;
    const arms = this.#arms;
    if (shop.active) Object.assign(arms, exchange.theirs);
    else Object.assign(arms, restingArms());
    if (move) {
      const { there } = BEND;
      const up = Math.abs(this.#at - there) / (this.#at < there ? there : 1 - there);
      arms.dip = 1 - MathUtils.smoothstep(up, 0.12, 1);
      arms.side = turnTo(move.to);
      if (this.#held || this.#moves.length > 1) arms.hold = Math.max(arms.hold, 1 - arms.dip);
    } else if (this.#strokes > 0) {
      const { x, z } = BREEDER_STALL.neck;
      const { smoothstep } = MathUtils;
      const on = smoothstep(this.#strokes, 0, 0.4) * smoothstep(STROKES - this.#strokes, 0, 0.5);
      arms.dip = on * 0.85;
      arms.side = Math.atan2(x, -z);
      [arms.stroke, arms.beat] = [on, this.#clock];
    } else arms.hold = 1;
    this.#dealer.deal(arms);
  }
}
