import { PETTING_CONFIG } from '../../data/petting';
import type { Hen } from '../entities/Fauna/Hen';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

const CONFIG = PETTING_CONFIG.hens;

/**
 * Cho gà ăn: a handful of grain is strewn on the ground, and the hens of the yard come running and
 * peck it up. Simulation only.
 */
export class HenFeeding implements Pastime {
  readonly id = 'hens';
  readonly target = 'hens';
  readonly active = false;
  readonly carries = null;
  readonly action = 'feedHens';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #hens: readonly Hen[];
  readonly #emit: OnPastime;
  /** Where the grain lies, and for how much longer. */
  readonly #grain = { x: 0, z: 0 };
  #left = 0;

  constructor(hens: readonly Hen[], emit: OnPastime) {
    [this.#hens, this.#emit] = [hens, emit];
  }

  get attended(): boolean {
    return this.#left > 0;
  }

  /** Where there is grain; null where there is none left. */
  get grain(): Spot | null {
    return this.#left > 0 ? this.#grain : null;
  }

  /** Seconds since it was strewn. */
  get since(): number {
    return CONFIG.lasts - this.#left;
  }

  get line(): string {
    return this.since < 1.4 ? 'strew' : 'peck';
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.#left > 0) return Infinity;
    const hen = this.#nearest(player);
    return hen ? away(player, hen.body) : Infinity;
  }

  interact(player: Performer): void {
    const hen = this.#nearest(player.position);
    if (this.#left > 0 || !hen) return;
    const { x, z } = player.position;
    const yaw = Math.atan2(x - hen.body.x, z - hen.body.z);
    player.face(yaw);
    // Not over their heads: no farther than the nearest of them.
    const far = Math.min(CONFIG.ahead, Math.max(away(player.position, hen.body), 0.9));
    this.#grain.x = x - Math.sin(yaw) * far;
    this.#grain.z = z - Math.cos(yaw) * far;
    this.#left = CONFIG.lasts;
    for (const each of this.#hens)
      if (!each.body.away && away(this.#grain, each.body) <= CONFIG.call)
        each.feed(this.#grain, CONFIG.lasts);
    this.#emit('strew', this.id);
  }

  update(dt: number): void {
    this.#left = Math.max(this.#left - dt, 0);
  }

  leave(): void {
    // The grain lies where it lies.
  }

  reset(): void {
    this.#left = 0;
  }

  #nearest(player: Spot): Hen | null {
    let nearest: Hen | null = null;
    let closest: number = CONFIG.reach;
    for (const hen of this.#hens) {
      const distance = away(player, hen.body);
      if (hen.body.away || distance > closest) continue;
      [nearest, closest] = [hen, distance];
    }
    return nearest;
  }
}
