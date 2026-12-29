import type { Folk } from '../entities/Folk/Folk';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';

/** Whoever walks is bumped into by a player who is so near; their body keeps so close to them. */
const BUMP = { near: 9, room: 2 } as const;

/**
 * The body of somebody who has left their place: it goes with them wherever the player is near
 * enough to run into them, and is nowhere else.
 */
export class LooseBody {
  readonly #world: CollisionWorld;
  readonly #person: Folk;
  /** Where they are bumped into while they are at work. */
  readonly #room: Bounds;
  /** Where the body was put last; null while nobody is near. */
  #at: { readonly x: number; readonly z: number } | null = null;

  constructor(world: CollisionWorld, person: Folk, room: Bounds) {
    [this.#world, this.#person, this.#room] = [world, person, room];
  }

  /** Nobody walks through somebody on their way: so far `away` from the player they are solid. */
  follow(away: number): void {
    if (away >= BUMP.near) {
      this.sink();
      return;
    }
    const { x, z } = this.#person;
    const at = this.#at;
    if (at && Math.hypot(x - at.x, z - at.z) < BUMP.room / 2) return;
    this.#at = { x, z };
    const { room } = BUMP;
    this.#world.moveMover(this.#person.solid, {
      minX: x - room,
      maxX: x + room,
      minZ: z - room,
      maxZ: z + room,
    });
    this.#person.rise();
  }

  sink(): void {
    this.#at = null;
    this.#person.sink();
  }

  /** They are back at their place, and their body with them. */
  settle(): void {
    this.#at = null;
    this.#world.moveMover(this.#person.solid, this.#room);
    this.#person.rise();
  }
}
