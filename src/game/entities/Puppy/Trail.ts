import type { Point3 } from '../../physics/CollisionWorld';

/** One of the crumbs: a spot where somebody has walked. */
export interface Crumb {
  x: number;
  y: number;
  z: number;
}

/**
 * The way that somebody has gone, as crumbs that lie along it: whoever follows it gets wherever
 * they went, round corners, over bridges and into houses, without having to look for a way. The
 * oldest crumb makes room for a new one; nothing is made or thrown away while playing.
 */
export class Trail {
  readonly #crumbs: readonly Crumb[];
  #first = 0;
  #count = 0;

  constructor(size: number) {
    this.#crumbs = Array.from({ length: size }, () => ({ x: 0, y: 0, z: 0 }));
  }

  get length(): number {
    return this.#count;
  }

  /** The crumb with this place on the way, from the oldest on; null past the end. */
  at(index: number): Readonly<Crumb> | null {
    if (index < 0 || index >= this.#count) return null;
    return this.#crumbs[(this.#first + index) % this.#crumbs.length] ?? null;
  }

  get last(): Readonly<Crumb> | null {
    return this.at(this.#count - 1);
  }

  /** Somebody has got here. Returns false if the oldest crumb had to go for it. */
  add({ x, y, z }: Point3): boolean {
    const full = this.#count === this.#crumbs.length;
    if (full) this.drop();
    const crumb = this.#crumbs[(this.#first + this.#count) % this.#crumbs.length];
    if (crumb) [crumb.x, crumb.y, crumb.z] = [x, y, z];
    this.#count += 1;
    return !full;
  }

  /** The oldest crumb has been passed. */
  drop(): void {
    if (this.#count === 0) return;
    this.#first = (this.#first + 1) % this.#crumbs.length;
    this.#count -= 1;
  }

  clear(): void {
    this.#count = 0;
  }

  /** Forgets whatever whoever is here has passed, or can leave out by going straight on. */
  pass(x: number, z: number, reach: number): void {
    for (;;) {
      const first = this.at(0);
      if (!first) return;
      const next = this.at(1);
      const away = Math.hypot(first.x - x, first.z - z);
      const nearer = next !== null && Math.hypot(next.x - x, next.z - z) < away;
      if (away > reach && !nearer) return;
      this.drop();
    }
  }
}
