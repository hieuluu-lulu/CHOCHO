import { FAVOUR_CONFIG as CONFIG } from '../../../data/chances';
import type { PastimeAction } from '../../../data/pastimes';
import { restingArms } from '../../entities/Figure/dealPoses';
import type { Spot } from '../../navigation/Spot';
import type { Point3 } from '../../physics/CollisionWorld';
import type { Dealer, Exchange, Handing } from '../Exchange';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from '../Pastime';
import type { Loose } from './Loose';

/** Whoever has lost something: a `Folk` is one. */
export interface Loser extends Dealer, Spot {
  readonly y: number;
  readonly atWork: boolean;
  deplore(): void;
  hail(x: number, z: number): void;
}

/** What is lost: how it is picked up and given back, and which lines tell of it. */
export interface FavourKind {
  readonly id: 'hat' | 'oranges';
  readonly pick: 'pickHat' | 'pickOrange';
  readonly give: 'giveHat' | 'giveOranges';
  /** Told while it lies about: 'chase', or 'gather'. */
  readonly loose: string;
  /** Whether one is told how many of them one has. */
  readonly counted: boolean;
  /** What goes from hand to hand for it, and what is given for it. */
  readonly handings: (thanks: () => void) => readonly Handing[];
}

export interface FavourSources {
  readonly kind: FavourKind;
  readonly things: readonly Loose[];
  readonly exchange: Exchange;
  readonly floorAt: (x: number, z: number) => number;
  readonly emit: OnPastime;
  /** It has got away from them; it is back; or they have had enough of waiting. */
  readonly onLost: (owner: Loser) => void;
  readonly onBack: (owner: Loser) => void;
}

/** Where it all begins from: the head, or the basket beside them. */
type From = () => Spot & { readonly y: number };

const REST = restingArms();

/**
 * Somebody loses something and cannot get at it: a hat on the wind, or a basket of oranges. The
 * player picks it up, brings it back, and it goes from hand to hand. Nobody has to: after a while
 * they see to it themselves. Simulation only.
 */
export class Favour implements Pastime {
  readonly id: 'hat' | 'oranges';
  readonly target: string;
  readonly gauge = null;
  readonly #sources: FavourSources;
  #phase: 'idle' | 'waits' | 'loose' | 'giving' = 'idle';
  #owner: Loser | null = null;
  #from: From = () => ({ x: 0, y: 0, z: 0 });
  #left = 0;
  #untilWail = 0;
  /** How it went, and for how much longer that is told. */
  #end: 'back' | 'gone' = 'gone';
  #told = 0;
  #near: Loose | null = null;

  constructor(sources: FavourSources) {
    this.#sources = sources;
    this.id = this.target = sources.kind.id;
  }

  /** Whether anything of it is going on. */
  get on(): boolean {
    return this.#phase !== 'idle';
  }

  /** Whoever it belongs to; null while it is over. */
  get owner(): Loser | null {
    return this.#owner;
  }

  /** Whether they still have it, and do not know what is coming. */
  get waits(): boolean {
    return this.#phase === 'waits';
  }

  /** How many of the things the player has on them. */
  get held(): number {
    let held = 0;
    for (const { state } of this.#sources.things) if (state === 'held') held += 1;
    return held;
  }

  /** Whether they are in the player's hands to be seen there, and not in anybody else's. */
  get carried(): number {
    return this.#phase === 'loose' ? this.held : 0;
  }

  get #complete(): boolean {
    return this.held === this.#sources.things.length;
  }

  get active(): boolean {
    return this.#phase === 'giving';
  }

  get attended(): boolean {
    return this.#phase === 'loose' || this.#told > 0;
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  get action(): PastimeAction | null {
    if (this.#phase !== 'loose') return null;
    return this.#complete ? this.#sources.kind.give : this.#sources.kind.pick;
  }

  get line(): string {
    if (this.#phase === 'loose') return this.#complete ? 'bring' : this.#sources.kind.loose;
    return this.#phase === 'giving' ? 'bring' : this.#end;
  }

  get count(): number | null {
    return this.#sources.kind.counted && this.#phase === 'loose' ? this.held : null;
  }

  get total(): number | null {
    return this.count === null ? null : this.#sources.things.length;
  }

  /** Something of somebody's is about to go: as soon as the player is there to see it. */
  begin(owner: Loser, from: From): void {
    [this.#owner, this.#from] = [owner, from];
    this.#phase = 'waits';
    this.#left = CONFIG.waits;
    this.#told = 0;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    const owner = this.#owner;
    this.#near = null;
    if (riding || this.#phase !== 'loose' || !owner) return Infinity;
    if (this.#complete) {
      const distance = away(player, owner);
      return distance <= CONFIG.give ? distance : Infinity;
    }
    let closest: number = CONFIG.pick;
    for (const thing of this.#sources.things) {
      const distance = away(player, thing);
      if (thing.state !== 'lying' || distance > closest) continue;
      [this.#near, closest] = [thing, distance];
    }
    return this.#near ? closest : Infinity;
  }

  interact(player: Performer): void {
    const owner = this.#owner;
    if (this.#phase !== 'loose' || !owner) return;
    const { emit } = this.#sources;
    if (!this.#complete) {
      const thing = this.#near;
      if (thing?.state !== 'lying') return;
      player.face(Math.atan2(player.position.x - thing.x, player.position.z - thing.z));
      thing.pick();
      const all = this.held === this.#sources.things.length;
      this.#left = all ? CONFIG.keeps : Math.max(this.#left, CONFIG.lies / 2);
      emit('pick', this.id);
      return;
    }
    this.#hand(player, owner);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    this.#told = Math.max(this.#told - dt, 0);
    const { things, exchange } = this.#sources;
    const owner = this.#owner;
    if (!owner) return;
    for (const thing of things) thing.step(dt, player.position);
    if (this.#phase === 'giving') {
      exchange.step(dt, player, steering);
      if (!exchange.isFor(this)) this.#finish(owner, player);
      return;
    }
    this.#left -= dt;
    if (!owner.atWork || this.#left <= 0) {
      this.#giveUp();
      return;
    }
    if (this.#phase === 'waits') {
      if (away(player.position, owner) <= CONFIG.notices) this.#lose(owner);
      return;
    }
    // They stay where they are, and look at whoever could help.
    owner.deal(REST);
    this.#untilWail -= dt;
    if (this.#untilWail > 0) return;
    this.#untilWail = CONFIG.wails;
    if (!this.#complete) owner.deplore();
  }

  leave(): void {
    if (this.#phase !== 'giving') return;
    // Whatever has begun is settled.
    this.#sources.exchange.leave();
  }

  reset(): void {
    if (this.#phase === 'giving') this.#sources.exchange.drop();
    for (const thing of this.#sources.things) thing.vanish();
    this.#phase = 'idle';
    this.#owner = null;
    this.#told = 0;
  }

  #lose(owner: Loser): void {
    const { things, onLost } = this.#sources;
    const from = this.#from();
    for (const thing of things) thing.escape(from);
    this.#phase = 'loose';
    this.#left = CONFIG.lies;
    this.#untilWail = 0;
    onLost(owner);
  }

  /** One steps up to them, and hands it over. */
  #hand(player: Performer, owner: Loser): void {
    const { exchange, kind, floorAt, emit } = this.#sources;
    if (exchange.open) return;
    const { position } = player;
    const towards = Math.atan2(position.x - owner.x, position.z - owner.z);
    const x = owner.x + Math.sin(towards) * CONFIG.apart;
    const z = owner.z + Math.cos(towards) * CONFIG.apart;
    this.#phase = 'giving';
    const handings = kind.handings(() => {
      emit('eat', this.id);
    });
    exchange.begin(this, player, owner, handings, {
      dealer: owner,
      place: { x, z, yaw: towards, floor: floorAt(x, z), height: 0, standing: true },
    });
    emit('give', this.id);
  }

  #finish(owner: Loser, { position }: Performer): void {
    for (const thing of this.#sources.things) thing.vanish();
    this.#over('back');
    owner.hail(position.x, position.z);
    this.#sources.onBack(owner);
    this.#sources.emit('won', this.id);
  }

  /** They have seen to it themselves. */
  #giveUp(): void {
    const seen = this.#phase === 'loose';
    for (const thing of this.#sources.things) thing.vanish();
    this.#over('gone');
    if (!seen) this.#told = 0;
  }

  #over(end: 'back' | 'gone'): void {
    this.#phase = 'idle';
    this.#owner = null;
    this.#end = end;
    this.#told = CONFIG.told;
  }
}
