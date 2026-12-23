import type { Object3D } from 'three';
import type { DogPlacement } from '../entities/Dog/Dog';
import type { SpawnPoint } from '../entities/Player/PlayerController';
import type { CollisionWorld } from '../physics/CollisionWorld';
import type { Solid } from '../physics/Solid';
import type { EncounterRules } from '../systems/EncounterSystem';
import type { AreaFinds } from '../systems/ExplorationSystem';
import type { AreaNotice } from '../systems/InteractionSystem';
import type { NavigationSystem } from '../systems/NavigationSystem';

/** Something visible and the collision shapes that belong to it. */
export interface BuiltArea {
  readonly object: Object3D;
  readonly solids: readonly Solid[];
}

/**
 * A place to play in, complete: what is drawn, what is solid, where the player starts and where
 * the dogs live. It owns no characters; a scene puts them into it.
 */
export interface Area {
  /** Sky, light, ground and scenery. */
  readonly object: Object3D;
  readonly world: CollisionWorld;
  /** Safe spot the player starts at and is brought back to. */
  readonly spawn: SpawnPoint;
  readonly navigation: NavigationSystem;
  readonly dogs: readonly DogPlacement[];
  /** Where the player is safe from a chase, and the routes along which dogs can be followed. */
  readonly encounters: EncounterRules;
  /** What can be read here. */
  readonly notices: readonly AreaNotice[];
  /** Keepsakes that lie around and places to discover. */
  readonly finds: AreaFinds;
  /** Poses whatever moves on its own, for a point in simulation time (seconds). */
  pose(time: number): void;
}
