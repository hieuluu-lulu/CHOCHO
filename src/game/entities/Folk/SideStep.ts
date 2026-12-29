import { FOLK_CONFIG } from '../../../data/folk';
import type { Spot } from '../../navigation/Spot';
import { yawTowards, type Visitor } from '../Fauna/AnimalBody';

const CONFIG = FOLK_CONFIG.bell;
/** Closer than this to where they are going is there. */
const THERE = 0.03;
/** So far from their place they are on their feet, and have let go of everything. */
const UPRIGHT = 0.3;

/** Whoever goes by, on a bicycle or on foot. */
export type Passer = Pick<Visitor, 'x' | 'z' | 'riding'>;

/**
 * How somebody gets out of the way and back again: how far they are from where they would be
 * otherwise. They start a moment after they are asked, hurry, stay for as long as somebody is
 * passing, and stroll back. Everybody with feet on the ground has one, whoever moves them besides.
 */
export class SideStep {
  /** How far they are out of their way, and how fast they are moving at the moment. */
  x = 0;
  z = 0;
  speed = 0;
  /** How far out of it they are heading. */
  toX = 0;
  toZ = 0;
  /** Where they left off, and will go on. */
  fromX = 0;
  fromZ = 0;
  /** Which way they turn: where they go, and once there to whoever is passing. */
  heading = 0;
  #delay = 0;
  #stay = 0;
  #alert = 0;

  /** Whether they are out of their way, or about to be. */
  get active(): boolean {
    return this.asked || this.out;
  }

  /** Whether they have been asked and are not on their way back yet. */
  get asked(): boolean {
    return this.toX !== 0 || this.toZ !== 0;
  }

  /** Whether they have left their place, and not only heard that they should. */
  get out(): boolean {
    return this.x !== 0 || this.z !== 0;
  }

  /** How much they walk instead of whatever they were doing, 0 to 1. */
  get astir(): number {
    return Math.min(Math.hypot(this.x, this.z) / UPRIGHT, 1);
  }

  /** Whether they have just heard a bell. */
  get alarmed(): boolean {
    return this.#alert > 0;
  }

  /** Where they are while they are out of their way. */
  get atX(): number {
    return this.fromX + this.x;
  }

  get atZ(): number {
    return this.fromZ + this.z;
  }

  /** A bell rings nearby: they look up. */
  hear(): void {
    this.#alert = CONFIG.lasts;
  }

  /** Time passes, and the fright with it. */
  fade(dt: number): void {
    this.#alert = Math.max(this.#alert - dt, 0);
  }

  /**
   * Off to a spot, from where they are now. Some are quicker than others: `seed` says who. Returns
   * whether they go: not if that is farther than anybody goes for a bicycle, or `far`.
   */
  leave(
    { x: fromX, z: fromZ }: Spot,
    x: number,
    z: number,
    seed: number,
    far: number = CONFIG.room,
  ): boolean {
    if (!this.reaches(fromX, fromZ, x, z, far)) return false;
    if (!this.active) [this.fromX, this.fromZ] = [fromX, fromZ];
    if (!this.asked) this.#delay = (CONFIG.delay * (seed % 5)) / 4;
    [this.toX, this.toZ] = [x - this.fromX, z - this.fromZ];
    this.#stay = CONFIG.stay;
    return true;
  }

  /** Whether a spot is near enough to where they left off, or are now if they have not left yet. */
  reaches(fromX: number, fromZ: number, x: number, z: number, far: number = CONFIG.room): boolean {
    const [homeX, homeZ] = this.active ? [this.fromX, this.fromZ] : [fromX, fromZ];
    return Math.hypot(x - homeX, z - homeZ) <= far;
  }

  /** It is not over yet: they stay where they went. */
  keep(): void {
    this.#stay = CONFIG.stay;
  }

  /** What they are needed for goes on: they go back at once. */
  recall(): void {
    this.toX = this.toZ = 0;
  }

  /** They are somewhere else altogether, and nobody has seen how. */
  cancel(): void {
    this.x = this.z = this.toX = this.toZ = this.speed = 0;
  }

  /** One step, while `passer` goes by: nobody goes back to a place somebody is still in. */
  step(dt: number, passer: Passer): void {
    this.speed = 0;
    this.heading = yawTowards(passer.x - this.atX, passer.z - this.atZ);
    this.#delay -= dt;
    if (this.#delay > 0) return;
    const away = Math.hypot(passer.x - this.fromX, passer.z - this.fromZ);
    const passing = away < (passer.riding ? CONFIG.passing : CONFIG.afoot);
    const [dx, dz] = [this.toX - this.x, this.toZ - this.z];
    const left = Math.hypot(dx, dz);
    if (left < THERE) {
      [this.x, this.z] = [this.toX, this.toZ];
      if (!this.asked) return;
      this.#stay -= dt;
      if (this.#stay <= 0 && !passing) this.recall();
      return;
    }
    // On the way back they wait for whoever is there; on the way out there is no time for that.
    if (!this.asked && (passing || this.#isBarred(passer, dx, dz))) return;
    const step = Math.min((this.asked ? CONFIG.hurry : CONFIG.back) * dt, left);
    this.speed = step / dt;
    this.x += (dx / left) * step;
    this.z += (dz / left) * step;
    this.heading = yawTowards(dx, dz);
  }

  /** Whether somebody stands right in front of them on the way (dx, dz). */
  #isBarred(passer: Passer, dx: number, dz: number): boolean {
    const [x, z] = [passer.x - this.atX, passer.z - this.atZ];
    return Math.hypot(x, z) < CONFIG.afoot && x * dx + z * dz > 0;
  }
}
