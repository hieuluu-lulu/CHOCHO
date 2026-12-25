import { MathUtils, Vector3 } from 'three';
import { SEAT_CONFIG as CONFIG } from '../../data/pastimes';
import type { Performer, Steering } from './Pastime';

/** A stool: where its middle is, how high the floor and the seat above it, and where it faces. */
export interface SeatPlace {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly floor?: number;
  readonly height?: number;
  /** A place to stand at: they walk up to it, and when they go they go from there. */
  readonly standing?: boolean;
  /** Where they get up to, if not right behind it, and how long it takes to get onto it. */
  readonly out?: { readonly x: number; readonly z: number; readonly yaw: number };
  readonly settle?: number;
}

const STILL = new Vector3();

/**
 * Somebody on a stool: they sit down in a moment, stay where they are, and get up again as soon
 * as they want to walk. Whoever still holds a key down from walking up stays seated. The same goes
 * for a place where one stands, like a counter.
 */
export class Seat {
  readonly #from = new Vector3();
  readonly #at = new Vector3();
  readonly #spot = new Vector3();
  readonly #pace = new Vector3();
  #place: SeatPlace | null = null;
  #turned = 0;
  #time = 0;
  /** How long it takes to get there. */
  #way: number = CONFIG.sitDown;
  #armed = false;
  #restless = 0;

  get taken(): boolean {
    return this.#place !== null;
  }

  /** Whether they have got there. */
  get settled(): boolean {
    return this.#place !== null && this.#time >= this.#way;
  }

  take(player: Performer, place: SeatPlace): void {
    const { x, z, yaw, floor = 0, height = CONFIG.height } = place;
    this.#place = place;
    this.#from.copy(player.position);
    this.#at.set(x, floor + height, z);
    // The short way round.
    this.#turned = MathUtils.euclideanModulo(player.facing - yaw + Math.PI, Math.PI * 2) - Math.PI;
    [this.#time, this.#restless, this.#armed] = [0, 0, false];
    const distance = this.#from.distanceTo(this.#at);
    const walk = place.standing === true ? distance / CONFIG.walk : 0;
    this.#way = Math.max(place.settle ?? CONFIG.sitDown, walk);
    this.#pace.subVectors(this.#at, this.#from).divideScalar(this.#way);
  }

  /** One step on the stool. False once they have got up, and stand behind it. */
  hold(dt: number, player: Performer, { moveX, moveY }: Steering): boolean {
    const place = this.#place;
    if (!place) return false;
    this.#time += dt;
    const wants = Math.hypot(moveX, moveY) > CONFIG.push;
    this.#armed ||= !wants;
    this.#restless = wants && this.#armed ? this.#restless + dt : 0;
    if (this.#restless > CONFIG.patience) {
      this.getUp(player);
      return false;
    }
    const share = MathUtils.smoothstep(this.#time / this.#way, 0, 1);
    this.#spot.lerpVectors(this.#from, this.#at, share);
    const pace = place.standing === true && !this.settled ? this.#pace : STILL;
    player.carry(this.#spot, pace, place.yaw + this.#turned * (1 - share));
    return true;
  }

  /** They get up, and stand where one gets up to. */
  getUp(player: Performer): void {
    const place = this.#place;
    if (!place) return;
    const { x, z, yaw, floor = 0, out } = place;
    const back = place.standing === true ? 0 : CONFIG.behind;
    if (out) this.#spot.set(out.x, 0, out.z);
    else this.#spot.set(x + Math.sin(yaw) * back, floor, z + Math.cos(yaw) * back);
    this.#place = null;
    player.placeAt(this.#spot, out?.yaw ?? yaw);
  }

  /** Up in a hurry: whoever sat there is on their own feet from here. */
  leave(): void {
    this.#place = null;
  }
}
