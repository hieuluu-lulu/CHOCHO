import { Vector3, type Object3D } from 'three';
import type { Cage } from '../../data/livestock';
import type { Hands } from '../../game/entities/Figure/Hands';
import { StallView } from '../../game/entities/Stock/StallView';
import type { Dealer, Exchange } from '../../game/pastimes/Exchange';
import type { Stand } from '../../game/pastimes/HomePlaces';
import type { StockShop } from '../../game/pastimes/stock/StockShop';
import { BREEDER_STALL } from '../../game/world/kit/breederStall';
import type { Spot } from '../../game/navigation/Spot';
import { Selling } from './Selling';

export interface StallSources {
  /** Her stool, and where one stands before it. */
  readonly seller: Stand;
  readonly stall: Spot;
  readonly exchange: Pick<Exchange, 'dealer' | 'passing' | 'theirs'>;
  readonly shop: Pick<StockShop, 'active' | 'shown'>;
  readonly cage: () => Cage | null;
  /** Who sells at a spot, null while nobody does; and their hands as they are drawn. */
  readonly dealerAt: (spot: Spot) => Dealer | null;
  readonly handsOf: (dealer: Dealer, alpha: number, time: number) => Hands | null;
}

/** The rope of a pig that is hers now goes over to a peg by her stool, in so many seconds. */
const TIES = 0.7;

/** O Lành's stall as it is to be seen: what she does, and everybody in her cages. */
export class StallShow {
  readonly #sources: StallSources;
  readonly #selling: Selling;
  readonly #view: StallView;
  readonly #peg: Vector3;
  readonly #hand = new Vector3();
  /** Hers, as they were drawn last; null while she is not there. */
  #hands: Hands | null = null;
  /** How far the rope is from the player's hand to hers, and from there to the peg. */
  #given = 0;
  #tied = 0;

  constructor(sources: StallSources) {
    this.#sources = sources;
    const { exchange, shop, cage, seller } = sources;
    this.#selling = new Selling({ exchange, shop, cage });
    this.#view = new StallView(seller);
    const { x, y, z } = BREEDER_STALL.peg;
    const [sin, cos] = [Math.sin(seller.yaw), Math.cos(seller.yaw)];
    this.#peg = new Vector3(seller.x + x * cos + z * sin, y, seller.z - x * sin + z * cos);
  }

  get object(): Object3D {
    return this.#view.object;
  }

  step(dt: number): void {
    this.#selling.step(dt);
    const { passing } = this.#sources.exchange;
    if (passing?.goods === 'rope') [this.#given, this.#tied] = [passing.given, 0];
    else if (this.#given > 0) this.#tied = Math.min(this.#tied + dt / TIES, 1);
  }

  update(alpha: number, time: number, eye: Readonly<Vector3>): void {
    const { stall, dealerAt, handsOf } = this.#sources;
    if (this.#view.isUnseen(eye) && !this.#sources.shop.active) this.#selling.forget();
    const dealer = dealerAt(stall);
    this.#hands = dealer ? handsOf(dealer, alpha, time) : null;
    const { held, packs, pack, given } = this.#selling;
    const moment = { open: dealer !== null, held, packs, pack, given };
    this.#view.update(moment, this.#hands, eye, time);
  }

  /** Moves the end of a pig's rope from the player's fist to wherever it is by now. */
  passOn(fist: Vector3): Vector3 {
    if (this.#given === 0) return fist;
    if (this.#hands) fist.lerp(this.#hands.at(1, this.#hand), this.#given);
    return fist.lerp(this.#peg, this.#hands ? this.#tied : 1);
  }

  /** Whether the rope is no longer in the player's hand. */
  get hasRope(): boolean {
    return this.#given > 0;
  }

  /** There is no pig there any more. */
  untie(): void {
    this.#given = this.#tied = 0;
  }

  dispose(): void {
    this.#view.dispose();
  }
}
