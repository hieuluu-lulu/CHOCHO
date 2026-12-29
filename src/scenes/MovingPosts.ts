import { FOLK_CONFIG } from '../data/folk';
import type { Spot } from '../game/navigation/Spot';
import type { Bounds, CollisionWorld } from '../game/physics/CollisionWorld';
import type { CylinderSolid } from '../game/physics/Solid';

/** So far under the ground is the body of somebody who is not there. */
const NOWHERE = -500;

type MovingCylinder = { -readonly [Key in keyof CylinderSolid]: CylinderSolid[Key] };

/** The bodies of people who play along: nobody walks through somebody who stands still. */
export class MovingPosts {
  readonly #solids: readonly MovingCylinder[];

  constructor(
    world: CollisionWorld,
    bounds: Bounds,
    count: number,
    radiusOf: (index: number) => number | undefined = () => undefined,
  ) {
    this.#solids = Array.from({ length: count }, (_, index) => ({
      kind: 'cylinder',
      ...{ x: bounds.minX, z: bounds.minZ, radius: radiusOf(index) ?? FOLK_CONFIG.radius },
      ...{ minY: NOWHERE, maxY: NOWHERE + FOLK_CONFIG.height, unseen: true },
    }));
    for (const solid of this.#solids) world.addMover(solid, bounds);
  }

  /** Whether the one with this number `stands` there, or can be run through. */
  put(index: number, { x, z }: Spot, stands: boolean): void {
    const solid = this.#solids[index];
    if (!solid) return;
    [solid.x, solid.z] = [x, z];
    solid.minY = stands ? 0 : NOWHERE;
    solid.maxY = solid.minY + FOLK_CONFIG.height;
  }

  /** Nobody of them is there any more. */
  clear(): void {
    this.#solids.forEach((solid, index) => {
      this.put(index, solid, false);
    });
  }
}
