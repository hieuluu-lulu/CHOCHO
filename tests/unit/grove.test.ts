import { describe, expect, it } from 'vitest';
import { BICYCLE_CONFIG } from '../../src/data/bicycle';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { Bicycle } from '../../src/game/entities/Bicycle/Bicycle';
import type { Visitor } from '../../src/game/entities/Fauna/AnimalBody';
import { FaunaSystem } from '../../src/game/systems/FaunaSystem';
import { WEAVERS } from '../../src/game/world/countryside/buildGrove';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { GROVE_FOLK } from '../../src/game/world/countryside/groveFolk';
import {
  acrossPond,
  BIRD_HUT,
  GROVE,
  ROOST_ISLET,
  ROOST_TREES,
} from '../../src/game/world/countryside/groveLayout';
import { perchesOf } from '../../src/game/world/kit/roostTree';
import { NEIGHBORHOOD_ANIMALS } from '../../src/game/world/neighborhood/neighborhoodAnimals';
import { NEIGHBORHOOD_FINDS } from '../../src/game/world/neighborhood/neighborhoodFinds';
import type { Station } from '../../src/game/world/terrain/Way';
import { actionsWith } from './actionsWith';
import { createNeighborhoodNav, roam } from './neighborhoodMap';

const DT = 1 / 60;
const { world } = createNeighborhoodNav();
const wayOf = (id: string): readonly Station[] =>
  COUNTRY_LANDSCAPE.stations[COUNTRY_LANDSCAPE.plan.ways.findIndex((way) => way.id === id)] ?? [];

describe('the end of the dyke', () => {
  const start = {
    x: -68,
    y: world.groundHeight(-68, -146, PLAYER_CONFIG.radius, Infinity),
    z: -146,
  };
  const within = { minX: -90, maxX: 60, minZ: -260, maxZ: -140 };
  const walking = roam(world, PLAYER_CONFIG.stepHeight, within, start);
  const near = (x: number, z: number, reach = 0.6): boolean =>
    walking.spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < reach);

  it('is open: from the dyke one walks into the wood, out to the egrets and home by the bridge', () => {
    for (const [name, x, z] of [
      ['on the dyke', -73, -180],
      ['where it comes down', -46, -237],
      ['on the deck', BIRD_HUT.x, BIRD_HUT.z],
      ['in the hut', BIRD_HUT.x - 3.4, BIRD_HUT.z],
      ['south of the pond', -13, -180],
      ['with the weavers', 25.6, -208],
      ['on the bridge', 20, -173.5],
      ['back on the way round', 20, -146],
    ] as const)
      expect(near(x, z), name).toBe(true);
    expect(walking.traps).toEqual([]);
  });

  it('ends at the river and at the canals', () => {
    const beyond = walking.spots.filter(
      ({ x, z }) => x < GROVE.minX || (z < GROVE.maxZ && x > GROVE.maxX) || z < GROVE.minZ,
    );
    expect(beyond).toEqual([]);
  });

  it('has a place to discover, where the deck is', () => {
    const place = NEIGHBORHOOD_FINDS.places.find(({ id }) => id === 'egret-garden');
    if (!place) throw new Error('No such place');
    expect(Math.hypot(place.x - BIRD_HUT.x, place.z - BIRD_HUT.z)).toBeLessThan(place.radius);
  });

  it.each([
    ['out', false],
    ['and back', true],
  ])('can be ridden through %s, over the bridge, without a crash', (_name, back) => {
    const stations = [...wayOf('grove'), ...wayOf('grove-south')];
    if (back) stations.reverse();
    const heading = (from: { x: number; z: number }, to: { x: number; z: number }): number =>
      Math.atan2(from.x - to.x, from.z - to.z);
    const [first, second] = stations;
    if (!first || !second) throw new Error('No way');
    const bicycle = new Bicycle(world, { x: first.x, z: first.z, yaw: heading(first, second) });
    bicycle.mount();
    let [target, seconds, crashes] = [1, 0, 0];
    while (target < stations.length && seconds < 120) {
      const { x, z } = bicycle.position;
      let goal = stations[target];
      while (goal && Math.hypot(goal.x - x, goal.z - z) < 4) goal = stations[(target += 1)];
      if (!goal) break;
      bicycle.step(DT, actionsWith({ moveY: 1, sprint: true }), heading({ x, z }, goal));
      seconds += DT;
      if (bicycle.crashed) crashes += 1;
    }
    expect(target).toBe(stations.length);
    expect(crashes).toBe(0);
    expect(seconds).toBeGreaterThan(200 / BICYCLE_CONFIG.topSpeed);
  });
});

describe('the egrets in their trees', () => {
  const FAR: Visitor = { x: BIRD_HUT.x, z: -232, facing: 0, speed: 0, riding: false };
  const colony = () => {
    const placements = NEIGHBORHOOD_ANIMALS.filter(({ kind }) => kind === 'roost');
    const fauna = new FaunaSystem(world, placements, () => undefined);
    return {
      birds: fauna.of('egret'),
      run: (seconds: number, visitor: Visitor, each?: () => void): void => {
        for (let step = 0; step < seconds / DT; step += 1) {
          fauna.update(DT, visitor);
          each?.();
        }
      },
    };
  };
  const perches = ROOST_TREES.flatMap((tree) => perchesOf(tree, ROOST_ISLET.height));

  it('are many, high up over the islet, and each has a bough of its own', () => {
    const { birds } = colony();
    expect(birds.length).toBeGreaterThan(40);
    expect(perches.length).toBeGreaterThan(birds.length + 10);
    for (const { x, y, z } of birds) {
      expect(y).toBeGreaterThan(4);
      expect(perches.some(([atX, atY, atZ]) => Math.hypot(atX - x, atY - y, atZ - z) < 0.01)).toBe(
        true,
      );
    }
    const spots = new Set(birds.map(({ x, y, z }) => [x, y, z].join(':')));
    expect(spots.size).toBe(birds.length);
  });

  it('come and go all day: some in the air, some down at the water, most at home', () => {
    const { birds, run } = colony();
    let [most, least, fishing] = [0, Infinity, 0];
    run(8, FAR);
    run(80, FAR, () => {
      const flying = birds.filter(({ wings }) => wings > 0.5).length;
      most = Math.max(most, flying);
      least = Math.min(least, birds.length - flying);
      if (birds.some(({ y, wings }) => y < 0.5 && wings < 0.2)) fishing += DT;
    });
    expect(most).toBeGreaterThanOrEqual(2);
    expect(least).toBeGreaterThan(birds.length * 0.7);
    expect(fishing).toBeGreaterThan(20);
    for (const { x, y, z, wings } of birds) {
      if (wings > 0.05 || y > 0.5) continue;
      expect(acrossPond(x, z)).toBeLessThan(1.1);
      expect(y).toBeGreaterThan(-0.45);
    }
    const sitting = birds.filter(({ y, wings }) => y > 3 && wings < 0.05);
    const spots = new Set(sitting.map(({ x, z }) => `${x.toFixed(2)}:${z.toFixed(2)}`));
    expect(spots.size).toBe(sitting.length);
  });

  it('let whoever walks up quietly watch them, and go up when somebody comes running', () => {
    const { birds, run } = colony();
    const flying = (): number => birds.filter(({ wings }) => wings > 0.5).length;
    const watcher = { ...FAR, z: BIRD_HUT.z + 1 };
    run(6, { ...watcher, speed: 2 });
    expect(flying()).toBeLessThan(9);
    run(1.6, { ...watcher, speed: 6 });
    expect(flying()).toBeGreaterThan(birds.length * 0.35);
    run(16, watcher);
    expect(flying()).toBeLessThan(9);
  });
});

describe('the weavers', () => {
  it('sit on their stools beside the way, each with a basket in the lap', () => {
    const weavers = GROVE_FOLK.flatMap(({ people }) => people).filter(
      ({ task }) => task === 'weave',
    );
    expect(weavers).toHaveLength(WEAVERS.length);
    for (const { x, z, seat } of weavers) {
      expect(seat).toBeGreaterThan(0.2);
      expect(COUNTRY_LANDSCAPE.heightAt(x, z)).toBeCloseTo(0.2, 5);
    }
  });
});
