import type { PastimeAction } from '../../data/pastimes';
import { SCOLD_CONFIG } from '../../data/scolding';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Scolding } from '../systems/Scolding';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

const { sorry: CONFIG } = SCOLD_CONFIG;

/**
 * Khoanh tay xin lỗi: whoever has told the player off, or mother at home, is told that they are
 * sorry, with folded arms and the head down. Halfway through it is forgiven.
 */
export class Apology implements Pastime {
  readonly id = 'sorry';
  readonly target = 'sorry';
  readonly line = 'sorry';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #scolding: Pick<Scolding, 'cross' | 'forgive' | 'hearOut'>;
  readonly #emit: OnPastime;
  #to: Spot | null = null;
  #time = 0;

  constructor(scolding: Pick<Scolding, 'cross' | 'forgive' | 'hearOut'>, emit: OnPastime) {
    this.#scolding = scolding;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#to !== null;
  }

  get carries(): 'sorry' | null {
    return this.active ? 'sorry' : null;
  }

  get action(): PastimeAction | null {
    return this.active ? null : 'sorry';
  }

  distanceFrom(player: Point3, riding: boolean): number {
    const { cross } = this.#scolding;
    if (riding || !cross) return Infinity;
    const far = away(player, cross);
    // Before anything else that one could do or say there: that comes after it.
    return far <= CONFIG.reach ? Math.min(far, 0.1) : Infinity;
  }

  interact(player: Performer): void {
    const { cross } = this.#scolding;
    if (this.active || !cross) return;
    this.#to = cross;
    this.#time = 0;
    this.#scolding.hearOut(CONFIG.lasts);
    const { position } = player;
    player.face(Math.atan2(position.x - cross.x, position.z - cross.z));
  }

  update(dt: number): void {
    if (!this.active) return;
    const before = this.#time;
    this.#time += dt;
    if (before < CONFIG.nods && this.#time >= CONFIG.nods) {
      this.#scolding.forgive();
      this.#emit('forgiven', this.id);
    }
    if (this.#time >= CONFIG.lasts) this.leave();
  }

  leave(): void {
    this.#to = null;
  }

  reset(): void {
    this.leave();
  }
}
