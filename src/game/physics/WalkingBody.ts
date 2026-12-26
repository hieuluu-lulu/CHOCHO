import type { Spot } from '../navigation/Spot';
import type { Bounds, CollisionWorld } from './CollisionWorld';
import type { CylinderSolid } from './Solid';

/** How big somebody is who is walked into, how far down their body goes, and how high up. */
interface Size {
  readonly radius: number;
  readonly height: number;
}

/** A body is filed for this much ground around it, so that it is not filed anew at every step. */
const ROOM = 2;
/** Far below everything there is. */
const NOWHERE = -500;
const NO_GROUND: Bounds = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };

/**
 * What is in the way of whoever runs into somebody who walks about: it keeps up with them while
 * they are out, and is nowhere the rest of the time.
 */
export class WalkingBody {
  readonly #world: CollisionWorld;
  readonly #solid: { -readonly [Key in keyof CylinderSolid]: CylinderSolid[Key] };
  readonly #height: number;
  /** Where it was filed last; null while it is nowhere. */
  #filed: Spot | null = null;

  constructor(world: CollisionWorld, { radius, height }: Size) {
    this.#world = world;
    this.#height = height;
    this.#solid = {
      kind: 'cylinder',
      ...{ x: 0, z: 0, radius, minY: NOWHERE, maxY: NOWHERE + height },
      // In the way of feet, not of eyes: neither a dog nor the camera is stopped by somebody.
      unseen: true,
    };
    world.addMover(this.#solid, NO_GROUND);
  }

  /** They stand here now. */
  follow(x: number, y: number, z: number): void {
    const solid = this.#solid;
    [solid.x, solid.z, solid.minY, solid.maxY] = [x, z, y, y + this.#height];
    const filed = this.#filed;
    if (filed && Math.hypot(x - filed.x, z - filed.z) < ROOM / 2) return;
    this.#filed = { x, z };
    const bounds = { minX: x - ROOM, maxX: x + ROOM, minZ: z - ROOM, maxZ: z + ROOM };
    this.#world.moveMover(solid, bounds);
  }

  /** They are indoors, or have a body of their own where they stand. */
  leave(): void {
    if (this.#filed === null) return;
    this.#filed = null;
    [this.#solid.minY, this.#solid.maxY] = [NOWHERE, NOWHERE + this.#height];
  }
}
