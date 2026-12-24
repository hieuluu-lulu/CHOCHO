import { FOLK_CONFIG } from '../../data/folk';
import type { Visitor } from '../entities/Fauna/AnimalBody';
import type { Folk } from '../entities/Folk/Folk';
import type { CollisionWorld } from '../physics/CollisionWorld';

const { bell: CONFIG, radius, height } = FOLK_CONFIG;
/** A curb is stepped over; what is higher than this is not. */
const CURB = 0.32;

/**
 * Makes room for a bicycle that rings: whoever is in front of it goes to the side they are on, or
 * to the other one if there is no room and still time, and never into a stall or a ditch. A ring
 * is heard for a moment, so that it also clears what is round the next corner.
 */
export class BellClearing {
  readonly #world: CollisionWorld;
  /** Where somebody is going already, as pairs of coordinates: no two go to the same place. */
  readonly #taken: number[] = [];
  #ringing = 0;
  #due = 0;

  constructor(world: CollisionWorld) {
    this.#world = world;
  }

  ring(): void {
    this.#ringing = CONFIG.lasts;
    this.#due = 0;
  }

  /** Whether those in the way are to be asked in this step: a few times a second is enough. */
  begin(dt: number): boolean {
    this.#ringing -= dt;
    this.#due -= dt;
    if (this.#ringing <= 0 || this.#due > 0) return false;
    this.#due = CONFIG.every;
    this.#taken.length = 0;
    return true;
  }

  /** Asks one person, who may be in the way or not. */
  ask(person: Folk, rider: Visitor): void {
    const [sin, cos] = [Math.sin(rider.facing), Math.cos(rider.facing)];
    // From where they will be in a moment, if they are on their way out of it already.
    const [dx, dz] = [person.goalX - rider.x, person.goalZ - rider.z];
    const ahead = -dx * sin - dz * cos;
    const aside = dx * cos - dz * sin;
    if (Math.hypot(dx, dz) > CONFIG.hears) return;
    person.hear();
    if (!person.nimble || ahead < CONFIG.behind) return;
    const lane = CONFIG.lane + ahead * CONFIG.spread;
    if (Math.abs(aside) >= lane) {
      if (person.aside.asked) this.#keep(person);
      return;
    }
    const side = aside === 0 ? (person.placement.seed % 2) * 2 - 1 : Math.sign(aside);
    // In front of the wheel is no place to be, unless the wheel is still far off.
    const crosses = ahead > rider.speed * CONFIG.crossing + 1;
    for (const way of crosses ? [side, -side] : [side]) {
      for (const clear of [lane + CONFIG.spare, ...CONFIG.narrow]) {
        if (way === side && clear < Math.abs(aside) + 0.1) continue;
        const shift = way * clear - aside;
        const [x, z] = [person.goalX + cos * shift, person.goalZ - sin * shift];
        if (!this.#hasRoom(person, x, z)) continue;
        person.stepAside(x, z);
        this.#taken.push(x, z);
        return;
      }
    }
    if (person.aside.asked) this.#keep(person);
  }

  #keep(person: Folk): void {
    person.aside.keep();
    this.#taken.push(person.goalX, person.goalZ);
  }

  /** Whether they can go straight there, stand there, and nobody else is about to. */
  #hasRoom(person: Folk, x: number, z: number): boolean {
    for (let i = 0; i < this.#taken.length; i += 2) {
      const [otherX = 0, otherZ = 0] = [this.#taken[i], this.#taken[i + 1]];
      if (Math.hypot(x - otherX, z - otherZ) < radius * 2) return false;
    }
    const [middleX, middleZ] = [(person.x + x) / 2, (person.z + z) / 2];
    for (const y of [person.groundAt(x, z), person.groundAt(middleX, middleZ)])
      if (Math.abs(y - person.y) > CURB) return false;
    // They are not in their own way.
    const { solid } = person;
    const top = solid.maxY;
    solid.maxY = -Infinity;
    const [from, to] = [person.y + CURB, person.y + height];
    const clear = this.#world.isSegmentClear(person.x, person.z, x, z, radius, from, to);
    solid.maxY = top;
    return clear;
  }
}
