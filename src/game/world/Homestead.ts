import type { HomePlaces } from '../pastimes/HomePlaces';
import type { Obstacle } from '../physics/Obstacle';
import type { HomeFamily } from '../systems/VillagerRounds';
import type { HomeMeal } from './AreaLife';
import type { OpenHouse } from './OpenHouse';

/** Who lives in a house: the player, a friend of theirs, or nobody yet. */
export type Tenant = 'player' | 'friend' | 'nobody';

/** A home as it is laid out: every house that one of the players can live in has all of this. */
export interface HomePlan {
  /** The name of its front door on the ways home. */
  readonly id: string;
  readonly places: HomePlaces;
  readonly meal: HomeMeal;
  readonly family: HomeFamily;
}

/**
 * A home in the world. Among friends everybody has one of their own; those that nobody lives in
 * stand there with their doors and shutters closed.
 */
export interface Homestead extends HomePlan {
  readonly house: OpenHouse;
  /** What one bumps into where mother stands by day. */
  readonly body: Obstacle;
  readonly tenant: Tenant;
  /** Somebody moves in, or out. */
  settle(tenant: Tenant): void;
}
