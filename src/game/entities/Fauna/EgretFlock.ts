import { ANIMAL_CONFIG, type EgretPlacement } from '../../../data/animals';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { wait, type AnimalBody, type Dusk, type OnCall, type Visitor } from './AnimalBody';
import { Egret, type Perch } from './Egret';

const CONFIG = ANIMAL_CONFIG.egret;

/**
 * Đàn cò: a few egrets that keep together. They wade about the same place; when somebody comes too
 * close, or when they have had enough of it, one flies up and the others follow after it. In the
 * evening all of them fly home to their trees.
 */
export class EgretFlock {
  readonly bodies: readonly AnimalBody[];
  readonly #egrets: readonly Egret[];
  readonly #places: readonly Spot[];
  readonly #world: CollisionWorld;
  readonly #random: () => number;
  readonly #call: OnCall;
  readonly #level: number | null;
  /** Which place each of them stands at, and how long until it follows the first. */
  #at = 0;
  readonly #delays: number[];
  #rest: number;
  readonly #mount: AnimalBody | null;
  /** Boughs of the trees where they sleep; none if nobody knows. */
  readonly #trees: readonly Perch[];
  #homeward = false;

  constructor(
    { spots, count = 1, level }: EgretPlacement,
    mount: AnimalBody | null,
    world: CollisionWorld,
    random: () => number,
    call: OnCall,
    trees: readonly Perch[] = [],
  ) {
    this.#mount = mount;
    this.#trees = trees;
    this.#places = spots.map(([x, z]) => ({ x, z }));
    this.#world = world;
    this.#random = random;
    this.#call = call;
    this.#level = level ?? null;
    const first = this.#places[0] ?? { x: 0, z: 0 };
    this.#egrets = Array.from(
      { length: count },
      (_, index) =>
        new Egret(this.#beside(first, index), index === 0 ? mount : null, world, random, level),
    );
    this.#delays = this.#egrets.map(() => Infinity);
    this.bodies = this.#egrets.map(({ body }) => body);
    this.#rest = wait(CONFIG.stay, random);
  }

  update(dt: number, visitor: Visitor, dusk?: Dusk): void {
    if (dusk?.home === true) this.#goHome(dt);
    else if (this.#homeward) this.#comeBack();
    else this.#wade(dt, visitor);
  }

  /** One after the other they fly off, each as soon as it has come down from another flight. */
  #goHome(dt: number): void {
    if (!this.#homeward) {
      this.#homeward = true;
      this.#egrets.forEach((_, index) => {
        this.#delays[index] = index * CONFIG.delay.least + this.#random() * CONFIG.delay.spread;
      });
    }
    this.#egrets.forEach((egret, index) => {
      const delay = (this.#delays[index] ?? Infinity) - dt;
      this.#delays[index] = delay;
      if (delay <= 0 && !egret.flying) {
        this.#delays[index] = Infinity;
        const bough = this.#trees[Math.floor(this.#random() * this.#trees.length)];
        if (bough) {
          egret.flyTo(bough, 4 + index * CONFIG.apart, CONFIG.homeward);
          this.#call('flap', egret.body);
        }
      }
      if (!egret.body.away) egret.update(dt);
    });
  }

  /** All of them are gone by now: in the morning they are where the first day found them. */
  #comeBack(): void {
    this.#homeward = false;
    this.#at = 0;
    this.#rest = wait(CONFIG.stay, this.#random);
    const first = this.#places[0] ?? { x: 0, z: 0 };
    this.#egrets.forEach((egret, index) => {
      this.#delays[index] = Infinity;
      egret.comeBack(this.#beside(first, index), index === 0 ? this.#mount : null);
    });
  }

  #wade(dt: number, visitor: Visitor): void {
    const egrets = this.#egrets;
    const settled = egrets.every(
      (egret, index) => !egret.flying && this.#delays[index] === Infinity,
    );
    if (settled) {
      this.#rest -= dt;
      const startled = egrets.findIndex((egret) => egret.startledBy(visitor));
      const riding = egrets.some((egret) => egret.riding);
      if (startled >= 0) this.#leave(visitor, startled, true);
      else if (this.#rest <= 0 && !riding)
        this.#leave(visitor, Math.floor(this.#random() * egrets.length), false);
    }
    egrets.forEach((egret, index) => {
      const delay = (this.#delays[index] ?? Infinity) - dt;
      this.#delays[index] = delay;
      if (delay <= 0) this.#send(egret, index);
      egret.update(dt);
    });
  }

  /** On to another of their places: away from whoever startled them, else to any. */
  #leave(visitor: Visitor, first: number, startled: boolean): void {
    this.#rest = wait(CONFIG.stay, this.#random);
    const mounted = this.#egrets.some((egret) => egret.riding);
    let [best, most] = [-1, -Infinity];
    this.#places.forEach(({ x, z }, index) => {
      if (index === this.#at && !mounted) return;
      const away = Math.hypot(x - visitor.x, z - visitor.z);
      if (away < CONFIG.wary) return;
      const worth = startled ? away : this.#random();
      if (worth > most) [best, most] = [index, worth];
    });
    if (best < 0) return;
    this.#at = best;
    this.#egrets.forEach((_, index) => {
      this.#delays[index] = index === first ? 0 : wait(CONFIG.delay, this.#random);
    });
  }

  #send(egret: Egret, index: number): void {
    this.#delays[index] = Infinity;
    const place = this.#places[this.#at];
    if (!place) return;
    // All of them swing out to the same side, one a little wider than the next.
    const side = this.#at % 2 === 0 ? 1 : -1;
    egret.flyTo(this.#beside(place, index), side * (6 + index * 1.3 + this.#random() * 5));
    this.#call('flap', egret.body);
  }

  /** Where one of them stands at a place: the first in the middle, the others round about. */
  #beside({ x, z }: Spot, index: number): Spot {
    if (index === 0) return { x, z };
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const angle = index * 2.4 + this.#random() * 0.7;
      const away = CONFIG.apart * Math.sqrt(index) * (1 + this.#random() * 0.5);
      const spot = { x: x + Math.cos(angle) * away, z: z + Math.sin(angle) * away };
      const y = this.#level ?? this.#world.terrainHeight(spot.x, spot.z);
      if (this.#world.isCircleFree(spot.x, spot.z, 0.3, y + 0.1, y + 0.8)) return spot;
    }
    return { x: x + index * 0.5, z };
  }
}
