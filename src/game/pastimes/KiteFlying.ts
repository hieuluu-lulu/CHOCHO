import { MathUtils, Vector3 } from 'three';
import { KITE_CONFIG as CONFIG, type PastimeAction } from '../../data/pastimes';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

/** Where kites hang that can be borrowed. */
export interface KiteStand {
  readonly x: number;
  readonly z: number;
}

/** The line is held at this height. */
const HAND = 0.75;
/** Below this it has come down. */
const DOWN = 0.7;
/** How quickly the kite follows its line. */
const FOLLOW = 2.4;

/**
 * Thả diều: take a kite from the stand and run to get it up; higher up the wind carries it, but
 * the wind comes and goes, and a tug at the line keeps the kite where it is. Wherever its owner is,
 * they can wind it in again.
 */
export class KiteFlying implements Pastime {
  readonly id = 'kite';
  readonly carries = null;
  readonly target = 'kite';
  readonly total = CONFIG.goal.height;
  readonly position = new Vector3();
  readonly previousPosition = new Vector3();
  readonly #stands: readonly KiteStand[];
  readonly #emit: OnPastime;
  #stand: KiteStand | null = null;
  #height = 0;
  #held = 0;
  #done = false;
  #rest = 0;
  #time = 0;
  #climb = 0;
  #atStand = false;
  /** Winding in the line, and how long until the next pull at it. */
  #reeling = false;
  #pull = 0;

  constructor(stands: readonly KiteStand[], emit: OnPastime) {
    this.#stands = stands;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#stand !== null;
  }

  get action(): PastimeAction | null {
    if (!this.#stand) return 'launch';
    return this.#atStand && this.#height < CONFIG.windHeight ? 'stow' : 'tug';
  }

  get other(): PastimeAction | null {
    return this.#stand && !this.#reeling ? 'reel' : null;
  }

  get count(): number | null {
    return Math.round(this.#height);
  }

  get gauge(): number | null {
    return Math.min(this.#held / CONFIG.goal.time, 1);
  }

  get line(): string {
    if (this.#reeling) return 'reel';
    if (this.#done) return 'done';
    if (this.#height < CONFIG.windHeight) return 'run';
    if (this.#climb < 0) return 'tug';
    return this.#height >= CONFIG.goal.height ? 'high' : 'climb';
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding) return Infinity;
    let nearest = Infinity;
    for (const stand of this.#stands) nearest = Math.min(nearest, away(player, stand));
    return nearest <= CONFIG.reach ? nearest : Infinity;
  }

  interact(player: Performer): void {
    if (!this.#stand) {
      this.#take(player);
      return;
    }
    if (this.action === 'stow') {
      this.leave();
      this.#emit('landed', this.id);
      return;
    }
    if (this.#rest > 0) return;
    // Whoever tugs at the line while winding it in lets the kite go up again.
    this.#reeling = false;
    this.#rest = CONFIG.tug.rest;
    this.#height = Math.min(this.#height + CONFIG.tug.lift, CONFIG.highest);
    this.#emit('tug', this.id);
  }

  /** Winds in the line, until the kite is back in the hand. */
  interactOther(): void {
    if (this.other === null) return;
    this.#reeling = true;
    this.#pull = 0;
  }

  update(dt: number, player: Performer): void {
    const stand = this.#stand;
    if (!stand) return;
    this.#time += dt;
    this.#rest = Math.max(this.#rest - dt, 0);
    const distance = away(player.position, stand);
    this.#atStand = distance <= CONFIG.reach;
    if (distance > CONFIG.leave) {
      this.leave();
      this.#emit('landed', this.id);
      return;
    }
    if (this.#reeling) {
      this.#pull -= dt;
      if (this.#pull <= 0) {
        this.#pull += CONFIG.reel.pull;
        this.#emit('reel', this.id);
      }
    }
    this.#climb = this.#climbNow(player.horizontalSpeed);
    this.#height = MathUtils.clamp(this.#height + this.#climb * dt, 0, CONFIG.highest);
    if (this.#height >= CONFIG.goal.height && !this.#done) {
      this.#held += dt;
      if (this.#held >= CONFIG.goal.time) {
        this.#done = true;
        this.#emit('done', this.id);
      }
    }
    this.previousPosition.copy(this.position);
    this.#fly(dt, player.position);
    if (this.#reeling && this.#height <= DOWN) {
      this.leave();
      this.#emit('landed', this.id);
    }
  }

  leave(): void {
    this.#stand = null;
    this.#height = 0;
    this.#held = 0;
    this.#done = false;
    this.#atStand = false;
    this.#reeling = false;
  }

  reset(): void {
    this.leave();
  }

  #take(player: Performer): void {
    let nearest: KiteStand | null = null;
    for (const stand of this.#stands) {
      if (!nearest || away(player.position, stand) < away(player.position, nearest))
        nearest = stand;
    }
    if (!nearest) return;
    this.#stand = nearest;
    this.#atStand = true;
    this.#height = DOWN;
    this.#time = 0;
    this.#fly(Infinity, player.position);
    this.previousPosition.copy(this.position);
    this.#emit('launch', this.id);
  }

  /** How fast it rises, or sinks. */
  #climbNow(speed: number): number {
    if (this.#reeling) return -CONFIG.reel.fall;
    if (speed >= CONFIG.runSpeed) return CONFIG.lift;
    if (this.#height < CONFIG.windHeight) return -CONFIG.fall;
    const { climb, sink, period } = CONFIG.gust;
    // Two waves that never quite repeat.
    const wind =
      Math.sin((this.#time / period) * Math.PI * 2) * 0.6 + Math.sin(this.#time * 0.37 + 1) * 0.4;
    return wind > 0 ? wind * climb : wind * sink;
  }

  /** At the end of its line, downwind, a little to the left and to the right. */
  #fly(dt: number, { x, y, z }: Point3): void {
    const { wind, slant } = CONFIG;
    const out = 1.2 + this.#height * slant;
    const sway = Math.sin(this.#time * 0.9) * this.#height * 0.09;
    const [toX, toY, toZ] = [
      x + wind.x * out - wind.z * sway,
      y + HAND + this.#height,
      z + wind.z * out + wind.x * sway,
    ];
    if (dt === Infinity) {
      this.position.set(toX, toY, toZ);
      return;
    }
    const follow = this.#reeling ? CONFIG.reel.follow : FOLLOW;
    this.position.x = MathUtils.damp(this.position.x, toX, follow, dt);
    this.position.y = MathUtils.damp(this.position.y, toY, follow, dt);
    this.position.z = MathUtils.damp(this.position.z, toZ, follow, dt);
  }
}
