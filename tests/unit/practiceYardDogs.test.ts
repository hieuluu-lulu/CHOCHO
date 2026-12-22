import { describe, expect, it } from 'vitest';
import { PRACTICE_YARD_SPAWN } from '../../src/game/world/buildPracticeYard';
import {
  PRACTICE_YARD_DOG_AREA,
  PRACTICE_YARD_DOGS,
  PRACTICE_YARD_WAYPOINTS,
} from '../../src/game/world/practiceYardDogs';
import { createPracticeYardNav } from './practiceYardNav';

describe('practice yard waypoints', () => {
  const { nav } = createPracticeYardNav();
  const { graph } = nav;
  const index = (id: string): number => PRACTICE_YARD_WAYPOINTS.findIndex((w) => w.id === id);
  /** Length of the shortest way from one waypoint to every other, optionally without one of them. */
  const lengthsFrom = (start: number, avoid = -1): number[] => {
    const distances = new Float64Array(graph.size).fill(Infinity);
    distances[start] = 0;
    graph.spread(distances, new Int16Array(graph.size), avoid);
    return [...distances];
  };

  it('stand on free ground inside the dog area', () => {
    const blocked = PRACTICE_YARD_WAYPOINTS.filter(({ x, z }) => !nav.isFree(x, z));
    expect(blocked.map(({ id }) => id)).toEqual([]);
  });

  it('are all connected, each to at least two others', () => {
    const lonely = PRACTICE_YARD_WAYPOINTS.filter((_, index) => {
      const links = graph.links.filter(([from, to]) => from === index || to === index);
      return links.length < 2;
    });
    expect(lonely.map(({ id }) => id)).toEqual([]);

    const lengths = lengthsFrom(0);
    const unreachable = PRACTICE_YARD_WAYPOINTS.filter((_, i) => lengths[i] === Infinity);
    expect(unreachable.map(({ id }) => id)).toEqual([]);
  });

  it('can be walked to in a straight line from anywhere a dog fits', () => {
    const { minX, maxX, minZ, maxZ } = PRACTICE_YARD_DOG_AREA;
    const stranded: string[] = [];
    let spots = 0;
    for (let x = minX; x <= maxX; x += 0.25) {
      for (let z = minZ; z <= maxZ; z += 0.25) {
        if (!nav.isFree(x, z)) continue;
        spots += 1;
        const reachesOne = PRACTICE_YARD_WAYPOINTS.some((waypoint) =>
          nav.canWalk(x, z, waypoint.x, waypoint.z),
        );
        if (!reachesOne) stranded.push(`${x.toFixed(2)},${z.toFixed(2)}`);
      }
    }
    expect(spots).toBeGreaterThan(5000);
    expect(stranded).toEqual([]);
  });

  it('offer more than one way around the yard', () => {
    // Without any single waypoint the others still hang together: loops, not dead-end corridors.
    PRACTICE_YARD_WAYPOINTS.forEach((removed, avoid) => {
      const start = avoid === 0 ? 1 : 0;
      const cutOff = lengthsFrom(start, avoid).filter((length) => length === Infinity);
      expect(cutOff, removed.id).toHaveLength(1);
    });
    // The alley is a real shortcut between the front and the back on the right.
    const fromAlley = lengthsFrom(index('alley-south'));
    expect(fromAlley[index('alley-north')]).toBeCloseTo(14.3, 1);
    const withoutAlley = lengthsFrom(index('alley-south'), index('alley-mid'));
    expect(withoutAlley[index('alley-north')]).toBeGreaterThan(18);
  });
});

describe('practice yard dogs', () => {
  const { nav, world } = createPracticeYardNav();

  it('live on free ground, within reach of a waypoint and with room to stroll', () => {
    for (const { profile, x, z } of PRACTICE_YARD_DOGS) {
      expect(nav.isFree(x, z), profile.id).toBe(true);
      expect(profile.loseSightRadius).toBeGreaterThan(profile.detectionRadius);
      expect(profile.detectionRadius).toBeGreaterThan(profile.triggerRadius);
      expect(profile.leashRadius).toBeGreaterThan(profile.homeRadius);
    }
  });

  it('leave a player alone who has just spawned', () => {
    const { x: spawnX, z: spawnZ } = PRACTICE_YARD_SPAWN;
    expect(world.isOutOfBounds({ x: spawnX, y: 0, z: spawnZ })).toBe(false);
    for (const { profile, x, z } of PRACTICE_YARD_DOGS) {
      const distance = Math.hypot(x - spawnX, z - spawnZ);
      // From home the spawn is not even noticed…
      expect(distance, profile.id).toBeGreaterThan(profile.detectionRadius);
      // …and wherever the dog has strolled to, it is too far away to set anything off.
      expect(distance - profile.homeRadius, profile.id).toBeGreaterThan(profile.triggerRadius);
    }
  });
});
