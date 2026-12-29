import type { Spot } from '../navigation/Spot';
import type { Passer, SideStep } from '../entities/Folk/SideStep';

/**
 * How easily somebody gets out of the way: on their feet with nothing to leave behind, busy with
 * something that they get up from only for a wheel that would hit them, or not at all.
 */
export type Ease = 'nimble' | 'settled' | 'rooted';

/**
 * Anybody with their feet on the ground who may be in the way of a bicycle: whoever rings asks
 * them to step aside, whichever part of the game they belong to.
 */
export interface Passerby extends Spot {
  readonly y: number;
  /** Tells them from each other: some are quicker than others. */
  readonly seed: number;
  /** Null for whoever hears nothing of it: they are not there, or asleep. */
  readonly ease: Ease | null;
  readonly aside: SideStep;
  /** Height of what they would stand on over there. */
  groundAt(x: number, z: number): number;
  /** One step out of the way, or back. Left out for whoever sees to that in a step of their own. */
  makeRoom?(dt: number, passer: Passer): void;
}
