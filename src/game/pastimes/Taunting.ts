import { HERD_CONFIG as CONFIG, type HerdEnd } from '../../data/herd';
import type { AnimalBody } from '../entities/Fauna/AnimalBody';
import type { Buffalo } from '../entities/Fauna/Buffalo';
import type { Foe } from '../entities/Fauna/Charge';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

export interface TauntSources {
  readonly herd: readonly Buffalo[];
  /** The player, as the animal sees them. */
  readonly foe: Foe;
  readonly emit: OnPastime;
  /** One nudge, and off they fly from this one, the way it ran. */
  readonly onToss: (animal: AnimalBody) => void;
  /** It is over, one way or another. */
  readonly onEnd: (end: HerdEnd) => void;
}

/**
 * Chọc trâu, chọc bò: from a few meters off a red cloth is waved at one, which scrapes the ground
 * and comes. Now one had better run: out of its pasture, up onto something, or into the water. It
 * is over when one is out of reach, when it is out of breath, or with a flight into the grass.
 * Simulation only; nobody touches the animal, and nobody is hurt.
 */
export class Taunting implements Pastime {
  readonly id = 'herd';
  readonly carries = null;
  readonly count = null;
  readonly total = null;
  readonly #sources: TauntSources;
  #animal: Buffalo | null = null;
  #near: Buffalo | null = null;
  #end: HerdEnd | null = null;
  #charging = false;
  /** For how much longer it is told how it went. */
  #told = 0;

  constructor(sources: TauntSources) {
    this.#sources = sources;
  }

  get active(): boolean {
    return this.#animal !== null;
  }

  get attended(): boolean {
    return this.#told > 0;
  }

  /** Once it has begun there is nothing for it but to run. */
  get action(): 'taunt' | null {
    return this.#animal ? null : 'taunt';
  }

  get target(): string {
    return (this.#animal ?? this.#near)?.kind ?? 'buffalo';
  }

  /** The one that is after the player; null for none. */
  get animal(): Buffalo | null {
    return this.#animal;
  }

  /** Whether the cloth is out: until it comes. */
  get waving(): boolean {
    return this.#animal?.charge?.phase === 'warns';
  }

  get line(): string {
    if (!this.#animal) return this.#end ?? 'safe';
    return this.waving ? 'warning' : 'charge';
  }

  /** How long it can still keep that up. */
  get gauge(): number | null {
    const charge = this.#animal?.charge;
    if (charge?.phase !== 'runs') return null;
    return Math.max(1 - charge.clock / CONFIG.lasts, 0);
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#near = null;
    if (riding || this.#sources.foe.out) return Infinity;
    const { least, most } = CONFIG.reach;
    let closest: number = most;
    for (const animal of this.#sources.herd) {
      const distance = away(player, animal.body);
      if (distance < least || distance >= closest || !animal.touchy) continue;
      [this.#near, closest] = [animal, distance];
    }
    return this.#near ? closest : Infinity;
  }

  interact(player: Performer): void {
    const animal = this.#near;
    if (this.#animal || !animal?.touchy) return;
    const { position } = player;
    player.face(Math.atan2(position.x - animal.body.x, position.z - animal.body.z));
    animal.provoke(this.#sources.foe);
    this.#animal = animal;
    this.#charging = false;
    this.#end = null;
    this.#told = 0;
    this.#sources.emit('taunt', this.id);
  }

  update(dt: number): void {
    this.#told = Math.max(this.#told - dt, 0);
    const animal = this.#animal;
    if (!animal) return;
    const { charge } = animal;
    if (charge?.phase === 'runs' && !this.#charging) {
      this.#charging = true;
      this.#sources.emit('charge', this.id);
    }
    if (charge?.end === null) return;
    this.#finish(charge?.end ?? 'safe', animal);
  }

  /** A dog comes along as well, which is enough: it lets go of them. */
  leave(): void {
    const animal = this.#animal;
    if (!animal) return;
    animal.charge?.drop();
    this.#animal = null;
  }

  reset(): void {
    this.leave();
    this.#told = 0;
  }

  #finish(end: HerdEnd, { body }: Buffalo): void {
    const { emit, onToss, onEnd } = this.#sources;
    this.#animal = null;
    this.#end = end;
    this.#told = CONFIG.told;
    if (end === 'tossed') {
      onToss(body);
      emit('toss', this.id);
    } else emit('won', this.id);
    onEnd(end);
  }
}
