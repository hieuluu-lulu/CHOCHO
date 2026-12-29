import type { Passer, SideStep } from '../entities/Folk/SideStep';
import type { Villager } from '../entities/Villager/Villager';
import type { Ease, Passerby } from './Passerby';

/**
 * Somebody of the story, as whoever rings a bell sees them. At their place, at the river and on
 * their way home they step aside like everybody else, and go on with it afterwards.
 */
export class PassingVillager implements Passerby {
  readonly seed: number;
  readonly #villager: Villager;
  readonly #floorAt: (x: number, z: number) => number;
  readonly #isAbout: () => boolean;

  /** `isAbout` is whether they are up, out here, and not in the middle of a talk. */
  constructor(
    villager: Villager,
    seed: number,
    floorAt: (x: number, z: number) => number,
    isAbout: () => boolean,
  ) {
    this.#villager = villager;
    this.seed = seed;
    this.#floorAt = floorAt;
    this.#isAbout = isAbout;
  }

  get x(): number {
    return this.#villager.placement.x;
  }

  get y(): number {
    return this.#villager.placement.y ?? 0;
  }

  get z(): number {
    return this.#villager.placement.z;
  }

  get ease(): Ease | null {
    const { placement, walking, atHome, aside } = this.#villager;
    if (!this.#isAbout()) return null;
    if (atHome) return 'rooted';
    if (walking || aside.active) return 'nimble';
    // No wheel gets behind a counter.
    if (!placement.solid) return 'rooted';
    return placement.seat || placement.work ? 'settled' : 'nimble';
  }

  get aside(): SideStep {
    return this.#villager.aside;
  }

  groundAt(x: number, z: number): number {
    return this.#floorAt(x, z);
  }

  makeRoom(dt: number, passer: Passer): void {
    this.#villager.makeRoom(dt, passer, this.#floorAt);
  }
}
