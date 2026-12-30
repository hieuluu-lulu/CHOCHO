import { FOLK_CONFIG } from '../../data/folk';
import type { Visitor } from '../entities/Fauna/AnimalBody';
import type { CollisionWorld } from '../physics/CollisionWorld';
import type { Passerby } from './Passerby';

const { bell: CONFIG, radius, height } = FOLK_CONFIG;
const { settled: SETTLED } = CONFIG;
/** A curb is stepped over; what is higher than this is not. */
const CURB = 0.32;
/** Nobody is in their own way, nor the stool they get up from: what is this close is left behind. */
const UP = 0.32;
/** A wheel that gets this close to somebody gets to them. */
const BEFORE = 0.75;
/** What there is to stand on is looked for from this far above the land. */
const STEP_UP = 0.9;

/**
 * Makes room for a bicycle that rings: whoever is in front of it goes to the side they are on, or
 * to the other one if there is no room and still time, or a little further along the road, and
 * never into a stall or a ditch. A ring is heard for a moment, so that it also clears what is
 * round the next corner. Whoever cannot get away at least looks up.
 */
export class BellClearing {
  readonly #world: CollisionWorld;
  /** Those who are not of the crowd: whoever plays, learns, tells a story or waits for a boat. */
  readonly #others: Passerby[] = [];
  /** Where somebody is going already, as pairs of coordinates: no two go to the same place. */
  readonly #taken: number[] = [];
  /** Where whoever is asked is now, the way the wheel goes, and how far to its right that is. */
  readonly #line = { x: 0, z: 0, sin: 0, cos: 1, off: 0 };
  #ringing = 0;
  #due = 0;
  /** Whether those in the way are asked in this step. */
  #asks = false;

  constructor(world: CollisionWorld) {
    this.#world = world;
  }

  /** From now on they hear the bell as well, and `attend` moves them. */
  join(people: Iterable<Passerby>): void {
    for (const person of people) this.#others.push(person);
  }

  get others(): readonly Passerby[] {
    return this.#others;
  }

  ring(): void {
    this.#ringing = CONFIG.lasts;
    this.#due = 0;
  }

  /** Whether those in the way are to be asked in this step: a few times a second is enough. */
  begin(dt: number): boolean {
    this.#ringing -= dt;
    this.#due -= dt;
    this.#asks = this.#ringing > 0 && this.#due <= 0;
    if (!this.#asks) return false;
    this.#due = CONFIG.every;
    this.#taken.length = 0;
    return true;
  }

  /** One step of everybody who has joined, after `begin` and after the crowd. */
  attend(dt: number, rider: Visitor): void {
    for (const person of this.#others) {
      if (this.#asks) this.ask(person, rider);
      if (!person.makeRoom) continue;
      person.aside.fade(dt);
      if (person.aside.active) person.makeRoom(dt, rider);
    }
  }

  /** Asks these without any bell: somebody would like to pass, or to be seen. */
  askAll(people: Iterable<Passerby>, rider: Visitor): void {
    this.#taken.length = 0;
    for (const person of people) this.ask(person, rider);
  }

  /** Asks one person, who may be in the way or not. */
  ask(person: Passerby, rider: Visitor): void {
    const { aside } = person;
    // From where they will be in a moment, if they are on their way out of it already.
    const fromX = aside.asked ? aside.fromX + aside.toX : person.x;
    const fromZ = aside.asked ? aside.fromZ + aside.toZ : person.z;
    const [dx, dz] = [fromX - rider.x, fromZ - rider.z];
    if (Math.hypot(dx, dz) > CONFIG.hears) return;
    const { ease } = person;
    if (ease === null) return;
    aside.hear();
    const [sin, cos] = [Math.sin(rider.facing), Math.cos(rider.facing)];
    const ahead = -dx * sin - dz * cos;
    if (ease === 'rooted' || ahead < CONFIG.behind) return;
    const off = dx * cos - dz * sin;
    const settled = ease === 'settled';
    const lane = settled ? SETTLED.lane : CONFIG.lane + ahead * CONFIG.spread;
    if (Math.abs(off) >= lane) {
      if (aside.asked) this.#keep(person, fromX, fromZ);
      return;
    }
    if (settled && !aside.asked) {
      if (ahead > rider.speed * SETTLED.time + SETTLED.near || !this.#isHit(person, rider)) return;
    }
    const line = this.#line;
    [line.x, line.z, line.sin, line.cos, line.off] = [fromX, fromZ, sin, cos, off];
    const side = off === 0 ? (person.seed % 2) * 2 - 1 : Math.sign(off);
    for (const along of CONFIG.along) {
      const left = ahead + Math.min(along, 0);
      const wide = !settled && along === 0 ? lane + CONFIG.spare : 0;
      for (const way of [side, -side])
        for (const clear of [wide, ...CONFIG.narrow]) {
          if (clear === 0) continue;
          // In front of the wheel is no place to be, unless the wheel is still far off.
          const crosses = way !== side || along < 0;
          const takes = (Math.abs(off) + clear) / CONFIG.hurry + CONFIG.crossing;
          if (crosses && left < rider.speed * takes + BEFORE) continue;
          if (this.#send(person, way * clear, along)) return;
        }
    }
    if (aside.asked) this.#keep(person, fromX, fromZ);
  }

  /** Has them go to a spot so far beside the line of the wheel, if there is room for them. */
  #send(person: Passerby, beside: number, along: number): boolean {
    const { x: fromX, z: fromZ, sin, cos, off } = this.#line;
    const shift = beside - off;
    // As good as where they are now is not good enough.
    const further = Math.abs(beside) >= Math.abs(off) + 0.1 || beside * off < 0;
    if (along === 0 && !further) return false;
    const x = fromX + cos * shift - sin * along;
    const z = fromZ - sin * shift - cos * along;
    if (!this.#hasRoom(person, x, z)) return false;
    person.aside.leave(person, x, z, person.seed);
    this.#taken.push(x, z);
    return true;
  }

  #keep({ aside }: Passerby, x: number, z: number): void {
    aside.keep();
    this.#taken.push(x, z);
  }

  /** Whether the wheel gets to them: whoever is behind a counter or a wall has nothing to fear. */
  #isHit({ x, y, z }: Passerby, rider: Visitor): boolean {
    const world = this.#world;
    const [dx, dz] = [x - rider.x, z - rider.z];
    const away = Math.hypot(dx, dz);
    if (away <= BEFORE) return true;
    const share = (away - BEFORE) / away;
    const land = world.terrainHeight(rider.x, rider.z);
    const floor = world.groundHeight(rider.x, rider.z, 0.1, land + STEP_UP);
    const [from, to] = [Math.min(floor, y) + CURB, Math.max(floor, y) + height];
    const [toX, toZ] = [rider.x + dx * share, rider.z + dz * share];
    return world.isSegmentClear(rider.x, rider.z, toX, toZ, radius, from, to, true);
  }

  /** Whether they can go straight there, stand there, and nobody else is about to. */
  #hasRoom(person: Passerby, x: number, z: number): boolean {
    const { x: fromX, y, z: fromZ } = person;
    if (!person.aside.reaches(fromX, fromZ, x, z)) return false;
    for (let i = 0; i < this.#taken.length; i += 2) {
      const [otherX = 0, otherZ = 0] = [this.#taken[i], this.#taken[i + 1]];
      if (Math.hypot(x - otherX, z - otherZ) < radius * 2) return false;
    }
    const far = Math.hypot(x - fromX, z - fromZ);
    let floor = y;
    for (let on = 0.5; on < far + 0.5; on += 0.5) {
      const share = Math.min(on / far, 1);
      floor = person.groundAt(fromX + (x - fromX) * share, fromZ + (z - fromZ) * share);
      if (Math.abs(floor - y) > CURB) return false;
    }
    // Out of their own body to begin with, and off whatever they sit on.
    const out = Math.min(UP / far, 0.9);
    const [outX, outZ] = [fromX + (x - fromX) * out, fromZ + (z - fromZ) * out];
    const [low, high] = [y + CURB, y + height];
    const world = this.#world;
    // On a bench they set out from within it, and have to be clear of it in the end.
    return (
      world.isSegmentClear(outX, outZ, x, z, radius, low, high) &&
      world.isCircleFree(x, z, radius, floor + CURB, floor + height, true)
    );
  }
}
