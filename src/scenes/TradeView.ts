import { Vector3 } from 'three';
import { CAMERA_CONFIG } from '../data/cameraConfig';
import type { Spot } from '../game/navigation/Spot';
import type { CollisionWorld } from '../game/physics/CollisionWorld';

/** Where somebody stands to trade, and which way they face. */
export interface Counter extends Spot {
  readonly yaw: number;
  /** How high the ground is there; 0 if left out. */
  readonly floor?: number;
}

/** Somebody who may stand in the way; `home` is whoever is not to be seen just now. */
interface Bystander extends Spot {
  readonly home: boolean;
}

/** How far it looks down at a counter, to see under the hat what hands do there. */
export const TRADE_PITCH = 0.1;
/**
 * How far round from behind the player it goes, best first: far enough to see both of those who
 * trade from the side, and less where something is in the way.
 */
const ASIDE: readonly number[] = [1.12, 0.9, 0.7, 0.5, 0.3];
/** At a puppy one can look from the other side as well: nobody stands behind it. */
export const ROUND_ABOUT: readonly number[] = [1.12, 0.9, 1.5, 0.7, 1.9, 2.3, 0.5, 2.7, 0.3];
/** It wants so much room, and nobody nearer than this to where it looks along. */
const ROOM = 2.2;
const ELBOW = 0.45;
/** So far to either side there must be room as well: it eases round, and is slow to arrive. */
const MARGIN = 0.25;
/** Whoever is this near the player is beside them, and not before the camera. */
const BESIDE = 0.7;
const STEP = 0.1;

/**
 * From where a deal is watched, or how somebody plays with a puppy. A market is full of posts and
 * of people who look on: every time it finds the side from which both of them can be seen, and
 * keeps to it.
 */
export class TradeView {
  readonly #world: CollisionWorld;
  readonly #people: readonly Bystander[];
  readonly #eye = new Vector3();
  readonly #arm = new Vector3();
  #counter: Counter | null = null;
  #heading = 0;

  constructor(world: CollisionWorld, people: readonly Bystander[]) {
    this.#world = world;
    this.#people = people;
  }

  /**
   * The heading to look along at a counter, for a camera that looks along `yaw` as it begins, and
   * down by `pitch`. `asides` is how far round it may go, best first.
   */
  headingFor(counter: Counter, yaw: number, pitch = TRADE_PITCH, asides = ASIDE): number {
    if (counter === this.#counter) return this.#heading;
    this.#counter = counter;
    // Rather on the side on which it is already.
    const side = Math.sin(yaw - counter.yaw) < -0.05 ? -1 : 1;
    let best = -1;
    for (const aside of asides)
      for (const way of [side, -side]) {
        const heading = counter.yaw + aside * way;
        const { room, elbow } = this.#look(counter, heading, pitch);
        const beside = Math.min(
          this.#look(counter, heading - MARGIN, pitch).room,
          this.#look(counter, heading + MARGIN, pitch).room,
        );
        const fits = Math.min(room / ROOM, beside / ROOM, elbow / ELBOW, 1);
        if (fits <= best) continue;
        [best, this.#heading] = [fits, heading];
        if (fits === 1) return heading;
      }
    return this.#heading;
  }

  /** How far back it gets along a heading, and how near anybody comes to its line of sight. */
  #look(
    { x, z, floor = 0 }: Counter,
    heading: number,
    pitch: number,
  ): { room: number; elbow: number } {
    const { distance, closeUp, pivotHeight, clearance } = CAMERA_CONFIG;
    const flat = Math.cos(pitch);
    const arm = this.#arm.set(Math.sin(heading) * flat, Math.sin(pitch), Math.cos(heading) * flat);
    const eye = this.#eye.set(x, floor + pivotHeight, z);
    const room = this.#world.castSphere(eye, arm, distance * closeUp, clearance);
    let elbow = Infinity;
    for (const person of this.#people) {
      if (person.home) continue;
      for (let out = BESIDE; out <= room + clearance; out += STEP)
        elbow = Math.min(elbow, Math.hypot(person.x - x - arm.x * out, person.z - z - arm.z * out));
    }
    return { room, elbow };
  }
}
