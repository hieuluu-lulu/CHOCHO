import { Vector3 } from 'three';
import type { Dog } from '../Dog/Dog';

/**
 * `worn`: on the player's foot. `flying`: thrown and in the air. `lying`: where it came down.
 * `carried`: a dog has made off with it.
 */
export type SandalState = 'worn' | 'flying' | 'lying' | 'carried';

/** One of the player's sandals, wherever it is. */
export class Sandal {
  readonly position = new Vector3();
  readonly previousPosition = new Vector3();
  readonly velocity = new Vector3();
  state: SandalState = 'worn';
  /** The way its toes point, around Y. */
  yaw = 0;
  /** Turns it has made in the air. */
  spin = 0;
  previousSpin = 0;
  /** Simulation time at which it came to lie where it is. */
  landedAt = 0;
  carrier: Dog | null = null;
}
