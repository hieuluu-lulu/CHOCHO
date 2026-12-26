import { ANIMAL_CONFIG, type RoostPlacement } from '../../../data/animals';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { wait, type AnimalBody, type Dusk, type OnCall, type Visitor } from './AnimalBody';
import { Egret, type Perch } from './Egret';

const CONFIG = ANIMAL_CONFIG.roost;
/** Of a bird that is down at the shore. */
const NONE = -1;

/**
 * Vườn cò: egrets that live together in the tops of a few trees, each on a perch of its own. All
 * day long one or another flies off for a round, comes down at the shore to fish for a while, or
 * changes places. Whoever rushes in below sends a good many of them up into the air. At night
 * they sit on their perches, and nothing gets them off.
 */
export class Roost {
  readonly bodies: readonly AnimalBody[];
  readonly #birds: readonly Egret[];
  readonly #perches: readonly Perch[];
  readonly #shore: readonly Perch[];
  /** Which perch each of them has. */
  readonly #at: number[];
  /** How long until each of them takes off, once it has been startled. */
  readonly #delays: number[];
  readonly #middle: { readonly x: number; readonly z: number };
  readonly #random: () => number;
  readonly #call: OnCall;
  #next: number;
  #calm = 0;

  constructor(
    { perches, shore, count }: RoostPlacement,
    world: CollisionWorld,
    random: () => number,
    call: OnCall,
  ) {
    this.#perches = perches.map(([x, y, z]) => ({ x, y, z }));
    this.#shore = shore.map(([x, z]) => ({ x, z }));
    this.#random = random;
    this.#call = call;
    // Shuffled, so that the free perches lie between those that are taken.
    const order = this.#perches.map((_, index) => index);
    for (let index = order.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      [order[index], order[other]] = [order[other] ?? 0, order[index] ?? 0];
    }
    this.#at = order.slice(0, count);
    this.#birds = this.#at.map(
      (perch) => new Egret(this.#perches[perch] ?? { x: 0, z: 0 }, null, world, random),
    );
    this.#delays = this.#birds.map(() => Infinity);
    this.bodies = this.#birds.map(({ body }) => body);
    const middle = { x: 0, z: 0 };
    for (const [x, , z] of perches) {
      middle.x += x / perches.length;
      middle.z += z / perches.length;
    }
    this.#middle = middle;
    this.#next = wait(CONFIG.leave, random);
  }

  update(dt: number, visitor: Visitor, dusk?: Dusk): void {
    if (dusk?.home === true) {
      this.#birds.forEach((bird, index) => {
        if (this.#at[index] === NONE) this.#send(index, visitor, true);
        bird.update(dt);
      });
      return;
    }
    this.#next -= dt;
    this.#calm -= dt;
    if (this.#next <= 0) {
      this.#next = wait(CONFIG.leave, this.#random);
      const airborne = this.#birds.filter(({ flying }) => flying).length;
      if (airborne < CONFIG.airborne)
        this.#send(Math.floor(this.#random() * this.#birds.length), visitor);
    }
    if (this.#calm <= 0 && this.#rushedBy(visitor)) this.#alarm();
    this.#birds.forEach((bird, index) => {
      const delay = (this.#delays[index] ?? Infinity) - dt;
      this.#delays[index] = delay;
      const wading = this.#at[index] === NONE;
      if (delay <= 0 || (wading && bird.startledBy(visitor))) this.#send(index, visitor, true);
      bird.update(dt);
    });
  }

  #rushedBy({ x, z, speed }: Visitor): boolean {
    const away = Math.hypot(x - this.#middle.x, z - this.#middle.z);
    return speed > CONFIG.alarm.speed && away < CONFIG.alarm.distance;
  }

  #alarm(): void {
    this.#calm = CONFIG.alarm.calm;
    this.#birds.forEach((_, index) => {
      if (this.#random() < CONFIG.alarm.share)
        this.#delays[index] = wait(CONFIG.alarm.delay, this.#random);
    });
  }

  /** To another perch in the trees or, if nobody has just frightened them, down to the shore. */
  #send(index: number, visitor: Visitor, startled = false): void {
    this.#delays[index] = Infinity;
    const bird = this.#birds[index];
    if (!bird || bird.flying) return;
    const goal = startled ? null : this.#shoreClearOf(visitor);
    const wide = (this.#random() < 0.5 ? 1 : -1) * (CONFIG.round + this.#random() * CONFIG.round);
    if (goal && this.#at[index] !== NONE && this.#random() < CONFIG.fishing) {
      this.#at[index] = NONE;
      bird.flyTo(goal, wide);
    } else {
      const free = this.#perches.flatMap((_, perch) => (this.#at.includes(perch) ? [] : [perch]));
      const perch = free[Math.floor(this.#random() * free.length)];
      const to = perch === undefined ? undefined : this.#perches[perch];
      if (perch === undefined || !to) return;
      this.#at[index] = perch;
      bird.flyTo(to, wide);
    }
    this.#call('flap', bird.body);
  }

  /** A spot at the shore where nobody is, neither a bird nor a person. */
  #shoreClearOf(visitor: Visitor): Perch | null {
    const spot = this.#shore[Math.floor(this.#random() * this.#shore.length)];
    if (!spot || Math.hypot(spot.x - visitor.x, spot.z - visitor.z) < CONFIG.wary) return null;
    const taken = this.#birds.some(({ home }) => Math.hypot(home.x - spot.x, home.z - spot.z) < 1);
    return taken ? null : spot;
  }
}
