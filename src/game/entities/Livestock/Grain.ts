import type { Spot } from '../../navigation/Spot';
import type { MutableSpot } from './BarnGround';
import type { BarnScene } from './BarnScene';
import type { Critter } from './Critter';

/** Grain lies in a ring this wide; each looks for another one after so long. */
const GRAIN = { ring: 0.46, each: 0.03, moves: 2.2, tries: 7 } as const;

/** Grain that somebody has strewn, for as long as there is any left. */
export class Grain {
  readonly #at: MutableSpot = { x: 0, z: 0 };
  readonly #spot: MutableSpot = { x: 0, z: 0 };
  #left = 0;

  get lies(): boolean {
    return this.#left > 0;
  }

  strew({ x, z }: Spot, seconds: number): void {
    [this.#at.x, this.#at.z, this.#left] = [x, z, seconds];
  }

  step(dt: number): void {
    this.#left = Math.max(this.#left - dt, 0);
  }

  /** To some grain that nobody else is at, as far as there is any. */
  gather(critter: Critter, flock: readonly Critter[], { random, ground }: BarnScene): void {
    const spot = this.#spot;
    const { x, z } = this.#at;
    const ring = GRAIN.ring + flock.length * GRAIN.each;
    let [bestX, bestZ, most] = [critter.body.x, critter.body.z, -Infinity];
    for (let attempt = 0; attempt < GRAIN.tries; attempt += 1) {
      const angle = random() * Math.PI * 2;
      const out = ring * Math.sqrt(0.05 + random() * 0.95);
      [spot.x, spot.z] = [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
      if (!ground.fits(critter.goer, spot.x, spot.z)) continue;
      let free = 0.1;
      for (const other of flock) {
        if (other === critter || other.doing !== 'eats') continue;
        const away = Math.hypot(other.goal.x - spot.x, other.goal.z - spot.z);
        free = Math.min(free, away - other.gait.radius - critter.gait.radius);
      }
      // Rather close by than right across the others.
      free -= critter.distanceTo(spot) * 0.08;
      if (free > most) [bestX, bestZ, most] = [spot.x, spot.z, free];
    }
    if (most === -Infinity) {
      [spot.x, spot.z] = [x, z];
      ground.nearest(critter.goer, spot, spot);
      [bestX, bestZ] = [spot.x, spot.z];
    }
    critter.head('eats', bestX, bestZ, GRAIN.moves * (0.6 + random() * 0.8));
  }
}
