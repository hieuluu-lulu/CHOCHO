import type { Spot } from '../../navigation/Spot';

/** Something that somebody has lost: still theirs, on its way, on the ground, or picked up. */
export type LooseState = 'theirs' | 'moving' | 'lying' | 'held' | 'gone';

/** A thing that has got away from its owner. */
export interface Loose extends Spot {
  readonly state: LooseState;
  /** Off it goes, from there. */
  escape(from: Spot & { readonly y: number }): void;
  /** One step, with the player at a spot. */
  step(dt: number, player: Spot): void;
  pick(): void;
  /** It is nowhere to be seen. */
  vanish(): void;
}

/** The ground as whatever rolls or hops over it knows it. */
export interface Lie {
  readonly floorAt: (x: number, z: number) => number;
  /** Whether something of that size could lie there: dry, level with `y`, and nothing in the way. */
  readonly isFree: (x: number, z: number, radius: number, y: number) => boolean;
}
