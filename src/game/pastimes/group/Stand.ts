import type { Spot } from '../../navigation/Spot';

/** Somewhere to stand, and the way one faces there. */
export interface Stand extends Spot {
  readonly yaw: number;
}
