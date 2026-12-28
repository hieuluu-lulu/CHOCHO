import type { CollisionWorld } from '../game/physics/CollisionWorld';

/** What somebody stands on is no higher than this over the land: a pavement, a veranda, a deck. */
const FLOOR = 0.6;

/** What people of the village stand on at a spot, wherever their way takes them. */
export function floorOf(
  world: Pick<CollisionWorld, 'groundHeight' | 'terrainHeight'>,
): (x: number, z: number) => number {
  return (x, z) => world.groundHeight(x, z, 0.1, world.terrainHeight(x, z) + FLOOR);
}
