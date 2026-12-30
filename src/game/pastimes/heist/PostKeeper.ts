import type { HeistPost } from '../../../../shared/sandalHeist';
import { HEIST_CONFIG as CONFIG } from '../../../data/heist';
import type { Spot } from '../../navigation/Spot';
import type { Bounds, CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import type { HeistPlace } from './HeistPlace';

export const isWithin = ({ minX, maxX, minZ, maxZ }: Bounds, { x, z }: Spot): boolean =>
  x > minX && x < maxX && z > minZ && z < maxZ;

/** So near to the middle of the hole one is under the hedge. */
const UNDER = { along: 0.95, aside: 0.8 } as const;

/** Whether somebody is on all fours: there is no other way through the hole. */
export function isInHole({ hole }: HeistPlace, { x, z }: Spot): boolean {
  const { inside, outside } = hole;
  const [ax, az] = [inside.x - outside.x, inside.z - outside.z];
  const length = Math.max(Math.hypot(ax, az), 1e-6);
  const [dx, dz] = [x - (inside.x + outside.x) / 2, z - (inside.z + outside.z) / 2];
  const [along, aside] = [Math.abs(dx * ax + dz * az), Math.abs(dx * az - dz * ax)];
  return along < UNDER.along * length && aside < UNDER.aside * length;
}

/** Higher than any pile of bricks. */
const OVERHEAD = 2.5;

/** What the player is at, by where they stand: at the gate, up on the bricks, or anywhere else. */
export class PostKeeper {
  readonly #place: HeistPlace;
  /** Whoever is below this looks at bricks, and not over the hedge. */
  readonly #up: number;
  #post: HeistPost = 'sneaks';
  /** Where the player stands; the same object in every step. */
  readonly feet: Spot = { x: 0, z: 0 };

  constructor(place: HeistPlace, world: CollisionWorld) {
    this.#place = place;
    const { x, z } = place.lookout;
    const ground = world.terrainHeight(x, z);
    this.#up = (ground + world.groundHeight(x, z, 0.1, ground + OVERHEAD)) / 2 - 0.05;
  }

  get post(): HeistPost {
    return this.#post;
  }

  forget(): void {
    this.#post = 'sneaks';
  }

  /** Looks where they stand by now. Whoever is at a post does not lose it by half a step. */
  look({ x, y, z }: Point3): HeistPost {
    const { lure, lookout } = this.#place;
    [this.feet.x, this.feet.z] = [x, z];
    const reach = (post: HeistPost, radius: number): number =>
      this.#post === post ? radius + CONFIG.edge : radius;
    if (Math.hypot(x - lure.x, z - lure.z) < reach('lures', CONFIG.lure)) this.#post = 'lures';
    else if (
      y >= this.#up &&
      Math.hypot(x - lookout.x, z - lookout.z) < reach('watches', CONFIG.watch)
    )
      this.#post = 'watches';
    else this.#post = 'sneaks';
    return this.#post;
  }
}
