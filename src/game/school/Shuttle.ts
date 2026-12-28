import type { Point3 } from '../physics/CollisionWorld';
import type { Stand } from '../pastimes/group/Stand';

const FLIGHT = 0.98;
/** So high over the ground is the foot that kicks it, and so much higher it flies. */
const FOOT = 0.34;
const HIGH = 1.55;
/** Kicked from so far before whoever kicks it. */
const AHEAD = 0.34;
/** Down it falls now and then: it is picked up, and goes on. */
const FALLEN = 2.6;
const LEAST = 6;
const SPREAD = 9;

/** Đá cầu: a shuttlecock that is kicked round in a ring, until somebody misses it. */
export class Shuttle {
  readonly position: { x: number; y: number; z: number };
  readonly #ring: readonly Stand[];
  readonly #random: () => number;
  /** Who has kicked it last, and since when it flies, or lies there. */
  #from = 0;
  #to = 1;
  #at = 0;
  #left: number;
  #fallen = false;

  constructor(ring: readonly Stand[], random: () => number) {
    this.#ring = ring;
    this.#random = random;
    this.#left = LEAST;
    const [first] = ring;
    this.position = { x: first?.x ?? 0, y: 0, z: first?.z ?? 0 };
  }

  get fallen(): boolean {
    return this.#fallen;
  }

  /** Whether somebody's foot has only just met it. */
  get justKicked(): boolean {
    return !this.#fallen && this.#at < 0.1;
  }

  /** How far up the foot of somebody in the ring is, 0 to 1. */
  kickOf(place: number): number {
    if (this.#fallen) return 0;
    const share = this.#at / FLIGHT;
    // Up it goes before the shuttlecock comes down on it, and down again after that.
    if (place === this.#to) return Math.max((share - 0.72) / 0.28, 0);
    return place === this.#from ? Math.max(1 - share / 0.3, 0) : 0;
  }

  /** How far down somebody is who picks it up, 0 to 1. */
  stoopOf(place: number): number {
    if (!this.#fallen || place !== this.#to) return 0;
    const share = this.#at / FALLEN;
    return share < 0.25 ? 0 : Math.sin(Math.min((share - 0.25) / 0.6, 1) * Math.PI);
  }

  step(dt: number): void {
    this.#at += dt;
    if (this.#fallen) {
      if (this.#at >= FALLEN) this.#kick(this.#to);
      else if (this.#at > FALLEN * 0.55) this.#hold(this.#to, (this.#at / FALLEN - 0.55) / 0.45);
      return;
    }
    const share = Math.min(this.#at / FLIGHT, 1);
    const [from, to] = [this.#footOf(this.#from), this.#footOf(this.#to)];
    this.position.x = from.x + (to.x - from.x) * share;
    this.position.z = from.z + (to.z - from.z) * share;
    this.position.y = FOOT + Math.sin(share * Math.PI) * HIGH;
    if (share < 1) return;
    this.#left -= 1;
    if (this.#left > 0) {
      this.#kick(this.#to);
      return;
    }
    this.#fallen = true;
    this.#at = 0;
    this.position.y = 0.05;
  }

  reset(): void {
    [this.#from, this.#to, this.#at, this.#left, this.#fallen] = [0, 1, 0, LEAST, false];
  }

  #kick(from: number): void {
    if (this.#fallen) this.#left = LEAST + Math.floor(this.#random() * SPREAD);
    this.#fallen = false;
    this.#from = from;
    this.#to =
      (from + 1 + Math.floor(this.#random() * (this.#ring.length - 1))) % this.#ring.length;
    this.#at = 0;
  }

  /** From the ground up into the hand. */
  #hold(place: number, share: number): void {
    const { x, z } = this.#footOf(place);
    [this.position.x, this.position.z] = [x, z];
    this.position.y = 0.05 + (FOOT - 0.05) * share;
  }

  #footOf(place: number): Pick<Point3, 'x' | 'z'> {
    const { x, z, yaw } = this.#ring[place] ?? { x: 0, z: 0, yaw: 0 };
    return { x: x - Math.sin(yaw) * AHEAD, z: z - Math.cos(yaw) * AHEAD };
  }
}
