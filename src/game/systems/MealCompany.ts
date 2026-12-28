import { APPETITE_CONFIG } from '../../data/appetite';
import { moveTowardsAngle } from '../../utils/moveTowardsAngle';
import type { Spot } from '../navigation/Spot';
import type { FeastSpot } from '../pastimes/Feast';

/** A stool for whoever comes along, and how one gets there from the place where they stand. */
export interface MealSeat {
  readonly stool: FeastSpot;
  readonly way: readonly Spot[];
}

const CONFIG = APPETITE_CONFIG.company;

/**
 * Whoever eats along: mother leaves her place when the player sits down at the table at home, comes
 * into the kitchen, sits down on a free stool, and eats a mouthful now and then; and she goes back
 * once the player has got up. Simulation only.
 */
export class MealCompany {
  readonly #from: Spot & { readonly y: number; readonly facing: number };
  readonly #seats: readonly MealSeat[];
  readonly #onBite: () => void;
  #way: readonly Spot[] = [];
  #stool: FeastSpot | null = null;
  /** How far along the way she is, in meters, and how long that is. */
  #along = 0;
  #long = 0;
  #sits = 0;
  #untilBite: number = CONFIG.bites;
  #lingers = 0;
  #speed = 0;
  x: number;
  z: number;
  yaw: number;
  previousX: number;
  previousZ: number;

  constructor(
    from: Spot & { readonly y: number; readonly facing: number },
    seats: readonly MealSeat[],
    onBite: () => void,
  ) {
    [this.#from, this.#seats, this.#onBite] = [from, seats, onBite];
    [this.x, this.z, this.yaw] = [from.x, from.z, from.facing];
    [this.previousX, this.previousZ] = [from.x, from.z];
  }

  /** Whether she is anywhere but at her own place. */
  get away(): boolean {
    return this.#stool !== null;
  }

  /** How much of her has sat down, from 0 to 1. */
  get sits(): number {
    return this.#sits;
  }

  get seated(): boolean {
    return this.#sits >= 1;
  }

  /** How high she is over the floor, once she sits. */
  get height(): number {
    return (this.#stool?.height ?? 0) * this.#sits;
  }

  get speed(): number {
    return this.#speed;
  }

  /** One step. `table` is where the player eats, null while they do not; `free` whether she is. */
  step(dt: number, table: FeastSpot | null, free: boolean): void {
    [this.previousX, this.previousZ] = [this.x, this.z];
    this.#speed = 0;
    if (!this.#stool) {
      if (!table || !free) return;
      const seat = this.#seats.find(({ stool }) => stool !== table);
      if (!seat) return;
      this.#stool = seat.stool;
      this.#way = [this.#from, ...seat.way];
      this.#long = lengthOf(this.#way);
      this.#along = 0;
    }
    this.#lingers = table ? CONFIG.lingers : Math.max(this.#lingers - dt, 0);
    const comes = table !== null || this.#lingers > 0;
    if (comes && this.#along < this.#long) this.#walk(dt, 1);
    else if (comes) this.#dine(dt);
    else if (this.#sits > 0) this.#settle(dt, -1);
    else this.#walk(dt, -1);
  }

  reset(): void {
    this.#stool = null;
    [this.#along, this.#sits, this.#speed, this.#lingers] = [0, 0, 0, 0];
    [this.x, this.z, this.yaw] = [this.#from.x, this.#from.z, this.#from.facing];
    [this.previousX, this.previousZ] = [this.x, this.z];
  }

  #walk(dt: number, way: 1 | -1): void {
    if (way < 0 && this.#along === 0) {
      // Back at her place: she turns round to whatever she does there.
      this.yaw = moveTowardsAngle(this.yaw, this.#from.facing, CONFIG.turn * dt);
      if (Math.abs(Math.sin((this.yaw - this.#from.facing) / 2)) < 0.02) this.reset();
      return;
    }
    this.#speed = CONFIG.walk;
    this.#along = Math.min(Math.max(this.#along + CONFIG.walk * dt * way, 0), this.#long);
    let left = this.#along;
    for (let index = 1; index < this.#way.length; index += 1) {
      const [from, to] = [this.#way[index - 1], this.#way[index]];
      if (!from || !to) break;
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      if (left > length && index < this.#way.length - 1) {
        left -= length;
        continue;
      }
      const share = length > 0 ? Math.min(left / length, 1) : 1;
      this.x = from.x + (to.x - from.x) * share;
      this.z = from.z + (to.z - from.z) * share;
      const heading = Math.atan2(-(to.x - from.x) * way, -(to.z - from.z) * way);
      this.yaw = moveTowardsAngle(this.yaw, heading, CONFIG.turn * dt);
      break;
    }
  }

  /** Down onto the stool from behind it, or up again. */
  #settle(dt: number, way: 1 | -1): void {
    const stool = this.#stool;
    const behind = this.#way.at(-1);
    if (!stool || !behind) return;
    this.#sits = Math.min(Math.max(this.#sits + (dt / CONFIG.sits) * way, 0), 1);
    const share = this.#sits * this.#sits * (3 - 2 * this.#sits);
    this.x = behind.x + (stool.x - behind.x) * share;
    this.z = behind.z + (stool.z - behind.z) * share;
    this.yaw = moveTowardsAngle(this.yaw, stool.yaw, CONFIG.turn * 2 * dt);
  }

  #dine(dt: number): void {
    if (this.#sits < 1) {
      this.#settle(dt, 1);
      return;
    }
    this.#untilBite -= dt;
    if (this.#untilBite > 0) return;
    this.#untilBite = CONFIG.bites;
    this.#onBite();
  }
}

function lengthOf(way: readonly Spot[]): number {
  let length = 0;
  way.forEach((spot, index) => {
    const before = way[index - 1];
    if (before) length += Math.hypot(spot.x - before.x, spot.z - before.z);
  });
  return length;
}
