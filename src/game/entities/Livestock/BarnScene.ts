import type { Spot } from '../../navigation/Spot';
import type { OnCall, Visitor } from '../Fauna/AnimalBody';
import type { BarnGround } from './BarnGround';

/** What goes on around the animals in a step. */
export interface BarnScene {
  readonly ground: BarnGround;
  readonly random: () => number;
  readonly call: OnCall;
  dt: number;
  visitors: readonly Visitor[];
  /** Time to be in; asleep; and the last of the night, when a cock begins to crow. */
  home: boolean;
  asleep: boolean;
  dawn: boolean;
  /** Whoever has the pole. */
  driver: Spot | null;
}
