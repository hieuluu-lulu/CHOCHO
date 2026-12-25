import { Vector3 } from 'three';
import {
  CATCHES,
  FISHING_CONFIG as CONFIG,
  type CatchId,
  type PastimeAction,
} from '../../data/pastimes';
import { CREEL_ROOM } from '../../data/work';
import type { Point3 } from '../physics/CollisionWorld';
import type { Purse } from '../systems/Purse';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from './Pastime';
import { Seat, type SeatPlace } from './Seat';

/** The stool one sits on to fish, and where the float comes down. */
export interface FishingSpot extends SeatPlace {
  /** Straight ahead lies the water, so far off and at this height. */
  readonly cast: number;
  readonly water: number;
}

/** Where the fish go: a player's `Purse` is one. */
export type Creel = Pick<Purse, 'fish' | 'keep'>;

const TOTAL_WEIGHT = CATCHES.reduce((sum, { weight }) => sum + weight, 0);

export type FishingPhase = 'idle' | 'ready' | 'flying' | 'waiting' | 'nibble' | 'bite' | 'result';

/**
 * Câu cá: sit down on the stool, cast, wait, and pull when the float goes under; not before, or
 * whatever nibbles is gone. One stays seated until one wants to walk. What is caught is looked at
 * and goes into the creel; once that is full, back into the water. Sandals are nobody's supper.
 */
export class Fishing implements Pastime {
  readonly id = 'fishing';
  readonly target = 'rod';
  /** So many fish go into the creel. */
  readonly total = CREEL_ROOM;
  readonly gauge = null;
  /** Where the float lies, once it has come down. */
  readonly float = new Vector3();
  readonly #spots: readonly FishingSpot[];
  readonly #random: () => number;
  readonly #creel: Creel;
  readonly #emit: OnPastime;
  #spot: FishingSpot | null = null;
  readonly #seat = new Seat();
  #phase: FishingPhase = 'idle';
  #timer = 0;
  #catch: CatchId | null = null;
  /** Whether there was no room for it. */
  #released = false;
  #early = false;

  constructor(spots: readonly FishingSpot[], random: () => number, creel: Creel, emit: OnPastime) {
    this.#spots = spots;
    this.#random = random;
    this.#creel = creel;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#phase !== 'idle';
  }

  get carries(): 'angling' | null {
    return this.active ? 'angling' : null;
  }

  get phase(): FishingPhase {
    return this.#phase;
  }

  /** Where the float lies on the water; null while there is none. */
  get bait(): Vector3 | null {
    const { phase } = this;
    return phase === 'waiting' || phase === 'nibble' || phase === 'bite' ? this.float : null;
  }

  /** What hangs on the line, while it is looked at. */
  get landed(): CatchId | null {
    return this.#phase === 'result' ? this.#catch : null;
  }

  /** How long the phase has still to go. */
  get left(): number {
    return this.#timer;
  }

  get action(): PastimeAction | null {
    return this.#phase === 'flying' ? null : this.bait ? 'pull' : 'cast';
  }

  get line(): string {
    if (this.#phase !== 'result') return this.#phase;
    if (this.#catch) return this.#released ? 'released' : `caught-${this.#catch}`;
    return this.#early ? 'early' : 'late';
  }

  /** How many fish are in the creel. */
  get count(): number {
    return this.#creel.fish;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    const spot = riding ? null : this.#nearest(player);
    return spot ? away(player, spot) : Infinity;
  }

  interact(player: Performer): void {
    switch (this.#phase) {
      case 'idle':
      case 'ready':
      case 'result':
        this.#cast(player);
        break;
      case 'waiting':
      case 'nibble':
        this.#end(null, true);
        break;
      case 'bite':
        this.#end(this.#draw(), false);
        break;
      case 'flying':
        break;
    }
  }

  update(dt: number, player: Performer, steering: Steering): void {
    if (this.#phase === 'idle') return;
    if (!this.#seat.hold(dt, player, steering)) {
      this.leave();
      return;
    }
    this.#timer -= dt;
    if (this.#timer > 0 || this.#phase === 'ready') return;
    switch (this.#phase) {
      case 'flying':
        this.#go('waiting', CONFIG.wait.least + this.#random() * CONFIG.wait.spread);
        this.#emit('plop', this.id);
        break;
      case 'waiting':
        this.#go('nibble', CONFIG.nibble);
        this.#emit('nibble', this.id);
        break;
      case 'nibble':
        this.#go('bite', CONFIG.bite);
        this.#emit('bite', this.id);
        break;
      case 'bite':
        this.#end(null, false);
        break;
      case 'result':
        // New bait on the hook, whenever they feel like it.
        this.#catch = null;
        this.#go('ready', 0);
        break;
    }
  }

  leave(): void {
    this.#phase = 'idle';
    this.#seat.leave();
    this.#spot = null;
    this.#catch = null;
  }

  reset(): void {
    this.leave();
  }

  #nearest(player: Point3): FishingSpot | null {
    let nearest: FishingSpot | null = null;
    let closest: number = CONFIG.reach;
    for (const spot of this.#spots) {
      const distance = away(player, spot);
      if (distance <= closest) [nearest, closest] = [spot, distance];
    }
    return nearest;
  }

  #cast(player: Performer): void {
    const spot = this.#spot ?? this.#nearest(player.position);
    if (!spot) return;
    if (!this.#seat.taken) this.#seat.take(player, spot);
    this.#spot = spot;
    this.float.set(
      spot.x - Math.sin(spot.yaw) * spot.cast,
      spot.water,
      spot.z - Math.cos(spot.yaw) * spot.cast,
    );
    this.#catch = null;
    this.#go('flying', CONFIG.flight);
    this.#emit('cast', this.id);
  }

  #end(landed: CatchId | null, early: boolean): void {
    this.#catch = landed;
    this.#early = early;
    this.#go('result', CONFIG.result);
    if (!landed) {
      this.#emit('miss', this.id);
      return;
    }
    this.#released = landed !== 'sandal' && !this.#creel.keep(landed);
    this.#emit('catch', this.id);
    this.#emit('done', this.id);
  }

  #go(phase: FishingPhase, time: number): void {
    this.#phase = phase;
    this.#timer = time;
  }

  #draw(): CatchId {
    let at = this.#random() * TOTAL_WEIGHT;
    for (const { id, weight } of CATCHES) {
      at -= weight;
      if (at < 0) return id;
    }
    return 'ro';
  }
}
