import { SOAK, SOAK_TIMES, type SoakLevel } from '../../data/ditch';

const LOWER: Readonly<Record<SoakLevel, SoakLevel>> = { 0: 0, 1: 0, 2: 1, 3: 2, 4: 3 };

/** How wet and muddy somebody is who has been in a ditch, and how they get dry again. */
export class Soak {
  #level: SoakLevel = SOAK.dry;
  #left = 0;

  get level(): SoakLevel {
    return this.#level;
  }

  /** Whether one can tell from afar, or from what they leave on the floor. */
  get muddy(): boolean {
    return this.#level >= SOAK.muddy;
  }

  /** Right under: with all that floats and lies in a ditch. */
  dunk(): void {
    this.#become(SOAK.green);
  }

  /** Splashed, or muddied in some other way: at least so wet they are now. */
  raise(level: SoakLevel): void {
    if (level >= this.#level) this.#become(level);
  }

  /** Something else to put on, or a proper bath: nothing is left of it. */
  clear(): void {
    this.#become(SOAK.dry);
  }

  step(dt: number): void {
    if (this.#level === SOAK.dry) return;
    this.#left -= dt;
    if (this.#left <= 0) this.#become(LOWER[this.#level]);
  }

  #become(level: SoakLevel): void {
    this.#level = level;
    this.#left = level === SOAK.dry ? 0 : SOAK_TIMES[level];
  }
}
