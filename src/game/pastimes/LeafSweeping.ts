import { SWEEPING_CONFIG as CONFIG } from '../../data/sweeping';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

/** Where the broom is while nobody holds it. */
export interface BroomRest extends Spot {
  readonly yaw: number;
  /** Against the trunk; else it lies on the ground. */
  readonly leans: boolean;
}

export interface SweepSources {
  /** Its place at the trunk, and the heap onto which everything is swept. */
  readonly place: Spot & { readonly yaw: number };
  readonly heap: Spot;
  /** How many leaves a broom of the player's has ever brought to the heap. */
  readonly brought: () => number;
  /** At night the court is left to the leaves. */
  readonly closed: () => boolean;
  readonly emit: OnPastime;
}

/**
 * Quét lá đa: with the second broom one goes slowly through the court of the pagoda, and the
 * leaves go along to the novice's heap. It can be put down anywhere, and does not leave the
 * pagoda. Simulation only; what the broom does to the leaves is theirs to know.
 */
export class LeafSweeping implements Pastime {
  readonly id = 'sweep';
  readonly target = 'broom';
  readonly carries = null;
  readonly total = CONFIG.leaves;
  readonly #sources: SweepSources;
  #rest: BroomRest;
  #held = false;
  #clock = 0;
  /** How many there had been when the player took it, and whether that has been enough. */
  #before = 0;
  #done = false;
  #strayed = false;
  #told = 0;

  constructor(sources: SweepSources) {
    this.#sources = sources;
    this.#rest = { ...sources.place, leans: true };
  }

  get active(): boolean {
    return this.#held;
  }

  get attended(): boolean {
    return this.#told > 0;
  }

  get action(): 'takeBroom' | 'putBroom' {
    return this.#held ? 'putBroom' : 'takeBroom';
  }

  get line(): string {
    if (this.#strayed) return 'strayed';
    return this.#done ? 'done' : 'sweep';
  }

  get count(): number | null {
    if (this.#strayed) return null;
    return Math.min(this.#sources.brought() - this.#before, CONFIG.leaves);
  }

  get gauge(): number | null {
    const { count } = this;
    return count === null ? null : count / CONFIG.leaves;
  }

  /** The clock of the broom while the player sweeps; null while they do not. */
  get sweeping(): number | null {
    return this.#held ? this.#clock : null;
  }

  /** Where the broom is to be seen; null while it is in the player's hands. */
  get rest(): BroomRest | null {
    return this.#held ? null : this.#rest;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.#held || this.#sources.closed()) return Infinity;
    const distance = away(player, this.#rest);
    return distance <= CONFIG.reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    const { emit, brought } = this.#sources;
    if (this.#held) this.#putDown(player);
    else {
      this.#held = true;
      this.#done = this.#strayed = false;
      this.#told = 0;
      this.#before = brought();
    }
    emit('broom', this.id);
  }

  update(dt: number, player: Performer): void {
    this.#told = Math.max(this.#told - dt, 0);
    const { place, heap, emit } = this.#sources;
    const strays = away(player.position, heap) > CONFIG.strays;
    if (!this.#held) {
      // Somebody has put it back by the time one comes again.
      if (strays && !this.#rest.leans) this.#rest = { ...place, leans: true };
      return;
    }
    this.#clock += dt;
    if (strays) {
      this.#held = false;
      this.#strayed = true;
      this.#told = CONFIG.told;
      this.#rest = { ...place, leans: true };
      emit('broom', this.id);
      return;
    }
    if (this.#done || (this.count ?? 0) < CONFIG.leaves) return;
    this.#done = true;
    emit('won', this.id);
    emit('done', this.id);
  }

  /** With a dog after them nobody holds on to a broom. */
  leave(): void {
    if (!this.#held) return;
    this.#held = false;
    this.#rest = { ...this.#sources.place, leans: true };
  }

  reset(): void {
    this.leave();
    this.#told = 0;
  }

  #putDown({ position, facing }: Performer): void {
    this.#held = false;
    const { place } = this.#sources;
    const near = away(position, place) <= CONFIG.reach * 1.6;
    this.#rest = near
      ? { ...place, leans: true }
      : { x: position.x, z: position.z, yaw: facing, leans: false };
    if (this.#done) this.#told = CONFIG.told;
  }
}
