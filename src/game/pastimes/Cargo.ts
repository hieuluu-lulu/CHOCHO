import type { Vector3 } from 'three';
import type { BicyclePlacement } from '../entities/Bicycle/Bicycle';
import type { Point3 } from '../physics/CollisionWorld';

/** The bicycle, as whoever takes it over the river handles it; a `RideSystem` does. */
export interface Cargo {
  readonly riding: boolean;
  readonly bicycle: { readonly position: Point3 } | null;
  /** Takes it on board, from under whoever sits on it. */
  load(): void;
  carry(position: Vector3, yaw: number): void;
  /** Puts it down on land. */
  unload(place: BicyclePlacement): void;
  /** Puts it down and whoever rode here back onto it. */
  lend(place: BicyclePlacement): void;
}
