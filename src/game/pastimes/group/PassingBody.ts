import type { Passer, SideStep } from '../../entities/Folk/SideStep';
import type { Ease, Passerby } from '../../systems/Passerby';
import type { Kid } from '../football/Kid';
import type { Walker } from './Walker';

interface PassingSources {
  /** Tells them from the others who hear the same bell. */
  readonly seed: number;
  readonly floorAt: (x: number, z: number) => number;
  /** How easily they get away from what they are at; null while they are not there. */
  readonly ease: () => Ease | null;
}

/** Somebody who plays along in a game of the village, as whoever rings a bell sees them. */
export class PassingBody implements Passerby {
  readonly seed: number;
  readonly #body: Kid;
  readonly #sources: PassingSources;

  constructor(body: Kid, sources: PassingSources) {
    this.#body = body;
    this.#sources = sources;
    this.seed = sources.seed;
  }

  get x(): number {
    return this.#body.x;
  }

  get y(): number {
    return this.#sources.floorAt(this.x, this.z);
  }

  get z(): number {
    return this.#body.z;
  }

  get ease(): Ease | null {
    return this.#sources.ease();
  }

  get aside(): SideStep {
    return this.#body.aside;
  }

  groundAt(x: number, z: number): number {
    return this.#sources.floorAt(x, z);
  }

  makeRoom(dt: number, passer: Passer): void {
    this.#body.makeRoom(dt, passer);
  }
}

/**
 * All who play along in a game, one after the other. They are quick on their feet but in the moods
 * that `ease` names, and nowhere once they are `gone`.
 */
export function passersOf<Mood extends string>(
  walkers: readonly Walker<Mood>[],
  {
    seed,
    floorAt,
    gone,
    ease,
  }: Pick<PassingSources, 'seed' | 'floorAt'> & {
    readonly gone: (index: number) => boolean;
    readonly ease: Readonly<Partial<Record<Mood, Ease | null>>>;
  },
): readonly Passerby[] {
  const moods: Readonly<Partial<Record<string, Ease | null>>> = ease;
  const easeOf = (mood: string): Ease | null => {
    const named = moods[mood];
    return named === undefined ? 'nimble' : named;
  };
  return walkers.map(
    (walker, index) =>
      new PassingBody(walker.body, {
        ...{ seed: seed + index, floorAt },
        ease: () => (gone(index) ? null : easeOf(walker.mood)),
      }),
  );
}
