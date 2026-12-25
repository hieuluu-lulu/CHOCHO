import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Bounds, Point3 } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import type { NavigationSystem } from '../../src/game/systems/NavigationSystem';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { buildNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { NEIGHBORHOOD_BOUNDS, NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import { createNeighborhoodNavigation } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { createFakeMaterials } from './fakeAssets';

/** The highest ledge a jumping player gets onto: the apex of a jump plus the landing tolerance. */
export const HOP = 1.16;
const CELL = 0.4;
const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** The hamlet as the game sets it up: its solids and the dogs' navigation over them. */
export function createNeighborhoodNav(): {
  solids: readonly Solid[];
  world: CollisionWorld;
  nav: NavigationSystem;
} {
  const { solids } = buildNeighborhood(createFakeMaterials());
  const world = new CollisionWorld(solids, NEIGHBORHOOD_BOUNDS, COUNTRY_LANDSCAPE);
  return { solids, world, nav: createNeighborhoodNavigation(world) };
}

export interface Roaming {
  /** Everywhere the player got to, on a grid. */
  readonly spots: readonly { readonly x: number; readonly y: number; readonly z: number }[];
  /** Spots that can be got to but not back from. */
  readonly traps: readonly string[];
  /** Whether the player got to within a grid cell of a spot on the ground, or at height `y`. */
  reaches(x: number, z: number, y?: number): boolean;
}

/**
 * Everywhere a player gets to from the spawn when ledges up to `climb` high can be taken: the step
 * height for walking, `HOP` for jumping. Works on a grid finer than the player is wide, and takes a
 * move only if the way from one cell to the next is clear, so nothing solid slips between two. With
 * `within` the player does not leave that part of the world, which is quicker.
 */
export function roam(
  world: CollisionWorld,
  climb: number,
  within?: Bounds,
  begin: Point3 = NEIGHBORHOOD_SPAWN,
): Roaming {
  const { radius, height } = PLAYER_CONFIG;
  const key = (i: number, j: number, y: number): string =>
    `${String(i)}|${String(j)}|${String(Math.round(y * 20))}`;
  const start = {
    i: Math.round(begin.x / CELL),
    j: Math.round(begin.z / CELL),
    y: begin.y,
  };
  const startKey = key(start.i, start.j, start.y);
  const seen = new Map([[startKey, start]]);
  const cameFrom = new Map<string, string[]>();
  const queue = [start];
  // The queue grows as it is read: the loop ends when nothing new turns up.
  for (const from of queue) {
    const fromKey = key(from.i, from.j, from.y);
    for (const [di, dj] of STEPS) {
      const [i, j] = [from.i + di, from.j + dj];
      const [x, z] = [i * CELL, j * CELL];
      if (world.isOutOfBounds({ x, y: from.y, z })) continue;
      if (within && (x < within.minX || x > within.maxX || z < within.minZ || z > within.maxZ))
        continue;
      const y = world.groundHeight(x, z, radius, from.y + climb + 0.001);
      if (!world.isCircleFree(x, z, radius, y + 0.02, y + height)) continue;
      // Up a ledge the move is made at its top, down a ledge at the level it starts from.
      const level = Math.max(from.y, y);
      const [fromX, fromZ] = [from.i * CELL, from.j * CELL];
      if (!world.isSegmentClear(fromX, fromZ, x, z, radius, level + 0.02, level + height)) continue;
      const toKey = key(i, j, y);
      cameFrom.set(toKey, [...(cameFrom.get(toKey) ?? []), fromKey]);
      if (seen.has(toKey)) continue;
      const to = { i, j, y };
      seen.set(toKey, to);
      queue.push(to);
    }
  }

  // Walk the same moves backwards from the spawn: whatever that misses has no way back.
  const canReturn = new Set([startKey]);
  const pending = [startKey];
  for (const current of pending) {
    for (const previous of cameFrom.get(current) ?? []) {
      if (canReturn.has(previous)) continue;
      canReturn.add(previous);
      pending.push(previous);
    }
  }

  const heights = new Map<string, number[]>();
  for (const { i, j, y } of seen.values()) {
    const cell = `${String(i)}|${String(j)}`;
    heights.set(cell, [...(heights.get(cell) ?? []), y]);
  }
  return {
    spots: [...seen.values()].map(({ i, j, y }) => ({ x: i * CELL, y, z: j * CELL })),
    traps: [...seen.keys()].filter((spot) => !canReturn.has(spot)),
    reaches(x, z, y = 0) {
      const [i, j] = [Math.round(x / CELL), Math.round(z / CELL)];
      return STEPS.some(([di, dj]) =>
        heights
          .get(`${String(i + di)}|${String(j + dj)}`)
          ?.some((height) => (y === 0 ? height < 0.2 : Math.abs(height - y) < 0.4)),
      );
    },
  };
}
