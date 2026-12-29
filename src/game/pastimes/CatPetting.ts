import { PETTING_CONFIG } from '../../data/petting';
import type { Cat } from '../entities/Fauna/Cat';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from './Pastime';
import { Seat } from './Seat';

const CONFIG = PETTING_CONFIG.cat;

/**
 * Vuốt mèo: one bends down to a cat that sits or lies there, and strokes it a few times; it shuts
 * its eyes and purrs. Whoever walks off in the middle of it has stroked it less. Simulation only.
 */
export class CatPetting implements Pastime {
  readonly id = 'cat';
  readonly target = 'cat';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #cats: readonly Cat[];
  readonly #emit: OnPastime;
  readonly #stand = new Seat();
  #near: Cat | null = null;
  #cat: Cat | null = null;
  #left = 0;
  #untilStroke = 0;
  #told = 0;

  constructor(cats: readonly Cat[], emit: OnPastime) {
    [this.#cats, this.#emit] = [cats, emit];
  }

  get active(): boolean {
    return this.#cat !== null;
  }

  /** The cat that is being stroked, for whoever shows it. */
  get cat(): Cat | null {
    return this.#cat;
  }

  /** One stays beside it, on one's feet. */
  get carries(): 'standing' | null {
    return this.#cat ? 'standing' : null;
  }

  get attended(): boolean {
    return this.#told > 0;
  }

  get action(): 'petCat' | null {
    return this.#cat ? null : 'petCat';
  }

  get line(): string {
    return this.#cat ? 'pet' : 'purr';
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#near = null;
    if (riding) return Infinity;
    let closest: number = CONFIG.reach;
    for (const cat of this.#cats) {
      const distance = away(player, cat.body);
      if (!cat.tame || distance > closest) continue;
      [this.#near, closest] = [cat, distance];
    }
    return this.#near ? closest : Infinity;
  }

  interact(player: Performer): void {
    const cat = this.#near;
    if (this.#cat || !cat?.tame) return;
    const { position } = player;
    const { x, y, z } = cat.body;
    const yaw = Math.atan2(position.x - x, position.z - z);
    const isLevel = Math.abs(position.y - y) <= CONFIG.level;
    const far = isLevel ? CONFIG.beside : Math.hypot(position.x - x, position.z - z);
    this.#stand.take(player, {
      ...{ x: x + Math.sin(yaw) * far, z: z + Math.cos(yaw) * far, yaw },
      ...{ floor: position.y, height: 0, standing: true },
    });
    this.#cat = cat;
    this.#left = CONFIG.lasts;
    this.#untilStroke = 0;
    this.#told = 0;
    cat.enjoy(CONFIG.lasts + CONFIG.stays);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    this.#told = Math.max(this.#told - dt, 0);
    const cat = this.#cat;
    if (!cat) return;
    const stays = this.#stand.hold(dt, player, steering);
    if (this.#stand.settled) this.#left -= dt;
    this.#untilStroke -= dt;
    if (this.#stand.settled && this.#untilStroke <= 0 && this.#left > 0.4) {
      this.#untilStroke = CONFIG.stroke;
      this.#emit('purr', this.id);
    }
    if (stays && this.#left > 0) return;
    this.leave();
    this.#told = CONFIG.told;
  }

  leave(): void {
    this.#stand.leave();
    this.#cat = null;
  }

  reset(): void {
    this.leave();
    this.#told = 0;
  }
}
