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
}

const STILL = new Vector3();

/**
 * Somebody on a stool: they sit down in a moment, stay where they are, and get up again as soon
 * as they want to walk. Whoever still holds a key down from walking up stays seated.
 */
export class Seat {
  readonly #from = new Vector3();
  readonly #at = new Vector3();
  readonly #spot = new Vector3();
  #place: SeatPlace | null = null;
  #turned = 0;
  #time = 0;
  #armed = false;
  #restless = 0;

  get taken(): boolean {
    return this.#place !== null;
  }

  take(player: Performer, place: SeatPlace): void {
    const { x, z, yaw, floor = 0, height = CONFIG.height } = place;
    this.#place = place;
    this.#from.copy(player.position);
    this.#at.set(x, floor + height, z);
    // The short way round.
    this.#turned = MathUtils.euclideanModulo(player.facing - yaw + Math.PI, Math.PI * 2) - Math.PI;
    [this.#time, this.#restless, this.#armed] = [0, 0, false];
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
      const { x, z, yaw, floor = 0 } = place;
      const back = CONFIG.behind;
      this.#spot.set(x + Math.sin(yaw) * back, floor, z + Math.cos(yaw) * back);
      this.#place = null;
      player.placeAt(this.#spot, yaw);
      return false;
    }
    const share = MathUtils.smoothstep(this.#time / CONFIG.sitDown, 0, 1);
    this.#spot.lerpVectors(this.#from, this.#at, share);
    player.carry(this.#spot, STILL, place.yaw + this.#turned * (1 - share));
    return true;
  }

  /** Up in a hurry: whoever sat there is on their own feet from here. */
  leave(): void {
    this.#place = null;
  }
}
