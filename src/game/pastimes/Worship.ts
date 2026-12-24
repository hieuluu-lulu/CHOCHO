import { MathUtils } from 'three';
import type { PastimeAction } from '../../data/pastimes';
import { RITES, WORSHIP_CONFIG as CONFIG, type Rite } from '../../data/worship';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from './Pastime';
import { Seat, type SeatPlace } from './Seat';

/** Where a rite is done, and what it is done towards: the sand of the burner, the altar table. */
export interface RitePlace extends SeatPlace {
  readonly rite: Rite;
  readonly focus: { readonly x: number; readonly y: number; readonly z: number };
}

/**
 * How far a rite has got. Incense: lighting, greeting, planting. Prayer: kneeling down, upright on
 * one's knees, down to the floor, getting up. An offering: raising the tray, putting it down.
 */
export type WorshipPhase =
  | 'idle'
  | 'lighting'
  | 'greeting'
  | 'planting'
  | 'kneeling'
  | 'upright'
  | 'bowing'
  | 'rising'
  | 'raising'
  | 'placing';

const LENGTHS: Readonly<Record<WorshipPhase, number>> = {
  idle: 0,
  lighting: CONFIG.light,
  greeting: CONFIG.greet,
  planting: CONFIG.plant,
  kneeling: CONFIG.kneel,
  upright: 0,
  bowing: CONFIG.prostrate,
  rising: CONFIG.rise,
  raising: CONFIG.raise,
  placing: CONFIG.place,
};
/** Within this far of one of the places one is told what is left to do. */
const NEAR = 15;
const FIRST: Readonly<Record<Rite, WorshipPhase>> = {
  incense: 'lighting',
  prayer: 'kneeling',
  offering: 'raising',
};
const ACTIONS: Readonly<Record<Rite, PastimeAction>> = {
  incense: 'incense',
  prayer: 'kneel',
  offering: 'offer',
};

/**
 * Lễ Phật: incense in the court, three bows on the cushion before the altar, and a tray of fruit
 * and flowers on its table, in whatever order. Nothing in it can be done wrong, and whoever would
 * rather walk on does so at any time. Doing it again is welcome and counts for nothing.
 */
export class Worship implements Pastime {
  readonly id = 'worship';
  readonly total = RITES.length;
  readonly #places: readonly RitePlace[];
  readonly #emit: OnPastime;
  readonly #seat = new Seat();
  readonly #done = new Set<Rite>();
  #place: RitePlace | null = null;
  /** The one that would be begun from where the player is. */
  #offered: RitePlace | null = null;
  #phase: WorshipPhase = 'idle';
  #time = 0;
  #bows = 0;
  #shaken = false;
  /** Whether the player is in the hall, or in the court before it. */
  #near = false;

  constructor(places: readonly RitePlace[], emit: OnPastime) {
    this.#places = places;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#phase !== 'idle';
  }

  /** Between one rite and the next one is told what is left, for as long as they are near. */
  get attended(): boolean {
    return this.#phase === 'idle' && this.#done.size > 0 && this.#near;
  }

  get carries(): 'praying' | 'kneeling' | 'offering' | 'reaching' | null {
    switch (this.#phase) {
      case 'idle':
        return null;
      case 'lighting':
      case 'greeting':
      case 'rising':
        return 'praying';
      case 'kneeling':
      case 'upright':
      case 'bowing':
        return 'kneeling';
      case 'raising':
        return 'offering';
      case 'planting':
      case 'placing':
        return 'reaching';
    }
  }

  get phase(): WorshipPhase {
    return this.#phase;
  }

  /** How far through the phase, 0 to 1. */
  get progress(): number {
    const length = LENGTHS[this.#phase];
    return length > 0 ? Math.min(this.#time / length, 1) : 0;
  }

  /** The rite that is going on, or the one that would be begun. */
  get place(): RitePlace | null {
    return this.#place ?? this.#offered;
  }

  has(rite: Rite): boolean {
    return this.#done.has(rite);
  }

  /** How deep somebody bows, or how high they lift what they hold: 0 to 1. */
  get gesture(): number {
    const share = this.progress;
    switch (this.#phase) {
      case 'greeting':
        return Math.sin(share * Math.PI) ** 2;
      case 'bowing':
        // Down, a while with the forehead on the floor, and up.
        return (
          MathUtils.smoothstep(share, 0.02, 0.36) * (1 - MathUtils.smoothstep(share, 0.6, 0.98))
        );
      case 'raising':
        return MathUtils.smoothstep(share, 0.15, 0.5) * (1 - MathUtils.smoothstep(share, 0.78, 1));
      case 'idle':
      case 'lighting':
      case 'planting':
      case 'kneeling':
      case 'upright':
      case 'rising':
      case 'placing':
        return 0;
    }
  }

  get action(): PastimeAction | null {
    if (this.#phase === 'upright') return 'bow';
    if (this.#phase !== 'idle') return null;
    return ACTIONS[this.#offered?.rite ?? 'incense'];
  }

  get target(): string {
    return this.place?.rite ?? 'incense';
  }

  get line(): string {
    if (this.#phase === 'idle') {
      const next = RITES.find((rite) => !this.#done.has(rite));
      return next ? `next-${next}` : 'blessed';
    }
    return this.#phase;
  }

  get count(): number {
    return this.#done.size;
  }

  /** Bows on one's knees, of three. */
  get gauge(): number | null {
    return this.#place?.rite === 'prayer' ? this.#bows / CONFIG.bows : null;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#offered = null;
    if (riding) return Infinity;
    let closest: number = CONFIG.reach;
    for (const place of this.#places) {
      const distance = away(player, place);
      if (distance > closest || Math.abs(player.y - (place.floor ?? 0)) > 0.6) continue;
      [this.#offered, closest] = [place, distance];
    }
    return this.#offered ? closest : Infinity;
  }

  interact(player: Performer): void {
    if (this.#phase === 'upright') {
      this.#enter('bowing');
      this.#emit('bow', this.id);
      return;
    }
    if (this.#phase !== 'idle') return;
    this.distanceFrom(player.position, false);
    const place = this.#offered;
    if (!place) return;
    this.#place = place;
    this.#bows = 0;
    this.#shaken = false;
    // On one's knees the floor is where the cushion is; on one's feet nothing is sat on.
    this.#seat.take(player, place);
    this.#enter(FIRST[place.rite]);
    if (place.rite === 'incense') this.#emit('light', this.id);
    if (place.rite === 'offering') this.#emit('raise', this.id);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    this.#near = this.#places.some((place) => away(player.position, place) < NEAR);
    if (this.#phase === 'idle') return;
    if (!this.#seat.hold(dt, player, steering)) {
      this.leave();
      return;
    }
    this.#time += dt;
    if (this.#phase === 'lighting' && !this.#shaken && this.progress >= CONFIG.shaken) {
      this.#shaken = true;
      this.#emit('shake', this.id);
    }
    const length = LENGTHS[this.#phase];
    if (length > 0 && this.#time >= length) this.#next();
  }

  leave(): void {
    this.#phase = 'idle';
    this.#place = null;
    this.#seat.leave();
  }

  reset(): void {
    this.leave();
    this.#done.clear();
    this.#near = false;
  }

  #enter(phase: WorshipPhase): void {
    this.#phase = phase;
    this.#time = 0;
  }

  #next(): void {
    switch (this.#phase) {
      case 'lighting':
        this.#enter('greeting');
        break;
      case 'greeting':
        this.#bows += 1;
        this.#enter(this.#bows < CONFIG.bows ? 'greeting' : 'planting');
        break;
      case 'kneeling':
        this.#enter('upright');
        break;
      case 'bowing':
        this.#bows += 1;
        this.#enter(this.#bows < CONFIG.bows ? 'upright' : 'rising');
        break;
      case 'raising':
        this.#enter('placing');
        break;
      case 'planting':
        this.#emit('burn', this.id);
        this.#finish('incense');
        break;
      case 'rising':
        this.#finish('prayer');
        break;
      case 'placing':
        this.#emit('offer', this.id);
        this.#finish('offering');
        break;
      case 'idle':
      case 'upright':
        break;
    }
  }

  #finish(rite: Rite): void {
    this.leave();
    if (this.#done.has(rite)) return;
    this.#done.add(rite);
    if (this.#done.size === this.total) this.#emit('done', this.id);
  }
}
