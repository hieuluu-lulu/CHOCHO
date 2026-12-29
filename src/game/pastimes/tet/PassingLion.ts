import type { Passer, SideStep } from '../../entities/Folk/SideStep';
import type { Ease, Passerby } from '../../systems/Passerby';
import type { LionTroupe } from './LionTroupe';

/** The lion, as whoever rings a bell sees it: the two under the cloth go aside together. */
export class PassingLion implements Passerby {
  readonly seed = 0;
  readonly #troupe: LionTroupe;
  readonly #floorAt: (x: number, z: number) => number;
  readonly #isOut: () => boolean;

  constructor(troupe: LionTroupe, floorAt: (x: number, z: number) => number, isOut: () => boolean) {
    this.#troupe = troupe;
    this.#floorAt = floorAt;
    this.#isOut = isOut;
  }

  get x(): number {
    return this.#troupe.front.x;
  }

  get y(): number {
    return this.#floorAt(this.x, this.z);
  }

  get z(): number {
    return this.#troupe.front.z;
  }

  /** Nobody drags it away from an envelope that is held out to it. */
  get ease(): Ease | null {
    if (!this.#isOut()) return null;
    return this.#troupe.treated === null ? 'nimble' : 'rooted';
  }

  get aside(): SideStep {
    return this.#troupe.aside;
  }

  groundAt(x: number, z: number): number {
    return this.#floorAt(x, z);
  }

  /** The troupe puts it there, wherever the parade has got to meanwhile. */
  makeRoom(dt: number, passer: Passer): void {
    this.aside.step(dt, passer);
  }
}
