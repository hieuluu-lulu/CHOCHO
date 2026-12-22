import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Level } from '../../src/game/world/Level';
import { buildXomNho } from '../../src/game/world/xomNho/buildXomNho';
import { createRandom } from '../../src/utils/createRandom';
import { createFakeAssets, createFakeMaterials } from './fakeAssets';

/** Side of the squares that the walkable ground is sampled in. */
export const CELL = 0.25;

export interface Probe {
  readonly level: Level;
  readonly world: CollisionWorld;
  /** Whether the player's body fits at a point of the ground. */
  readonly fits: (x: number, z: number) => boolean;
  /** Keys of every cell that can be walked to from the default spawn. */
  readonly reachable: ReadonlySet<string>;
  /** Whether a point lies in, or right next to, ground that can be walked to. */
  readonly isWithinReach: (x: number, z: number) => boolean;
}

export function cellKey(x: number, z: number): string {
  return `${String(Math.round(x / CELL))},${String(Math.round(z / CELL))}`;
}

let cached: Probe | undefined;

/** The neighborhood and its walkable ground, built once for all tests of a file. */
export function probeXomNho(): Probe {
  cached ??= probeLevel(
    buildXomNho(createFakeMaterials(), createFakeAssets().signs.regions, createRandom(20261222)),
  );
  return cached;
}

/** Flood-fills the ground a walking player can reach, starting at the default spawn. */
export function probeLevel(level: Level): Probe {
  const world = new CollisionWorld(level.solids, level.bounds);
  const { radius, height, stepHeight } = PLAYER_CONFIG;
  const fits = (x: number, z: number): boolean =>
    !world.overlapsCircle(x, z, radius, stepHeight, height);

  const start = level.spawns[level.defaultSpawn];
  if (!start) throw new Error('The level has no default spawn.');
  const reachable = new Set<string>([cellKey(start.x, start.z)]);
  const queue: [number, number][] = [[Math.round(start.x / CELL), Math.round(start.z / CELL)]];
  const { minX, maxX, minZ, maxZ } = level.bounds;
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [column, row] = next;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const [x, z] = [(column + dx) * CELL, (row + dz) * CELL];
      const key = cellKey(x, z);
      if (reachable.has(key) || x < minX || x > maxX || z < minZ || z > maxZ || !fits(x, z))
        continue;
      reachable.add(key);
      queue.push([column + dx, row + dz]);
    }
  }

  const isWithinReach = (x: number, z: number): boolean => {
    for (const dx of [-CELL, 0, CELL]) {
      for (const dz of [-CELL, 0, CELL]) {
        if (reachable.has(cellKey(x + dx, z + dz))) return true;
      }
    }
    return false;
  };
  return { level, world, fits, reachable, isWithinReach };
}
