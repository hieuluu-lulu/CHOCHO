import type { Object3D } from 'three';
import type { DogPlacement } from '../entities/Dog/Dog';
import type { SpawnPoint } from '../entities/Player/PlayerController';
import type { CollisionWorld } from '../physics/CollisionWorld';
import type { Solid } from '../physics/Solid';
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
  /** Poses whatever moves on its own, for a point in simulation time (seconds). */
  pose(time: number): void;
}
