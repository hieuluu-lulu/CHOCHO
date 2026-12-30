import { describe, expect, it } from 'vitest';
import { FURNISHING_SPOTS } from '../../src/data/furnishings';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import type { Bounds } from '../../src/game/physics/CollisionWorld';
import type { Homestead } from '../../src/game/world/Homestead';
import {
  FRIENDS_GREEN,
  FRIENDS_GROUNDS,
  FRIENDS_LANE,
  LANE_GAP,
} from '../../src/game/world/countryside/friendsLaneLayout';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { FRIEND_COMPOUNDS } from '../../src/game/world/neighborhood/friendsLane';
import { HOME_PLANS } from '../../src/game/world/neighborhood/homePlans';
import { EDGE } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_DOGS } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { createFakeAssets } from './fakeAssets';
import { roam } from './neighborhoodMap';

const { radius, height, stepHeight } = PLAYER_CONFIG;
const isIn = ({ minX, maxX, minZ, maxZ }: Bounds, x: number, z: number): boolean =>
  x > minX && x < maxX && z > minZ && z < maxZ;

describe('the lane of the friends', () => {
  const area = createNeighborhood(createFakeAssets());
  const { world, homesteads } = area;
  const lane = homesteads.slice(1);
  /** On foot from the end of the cross lane, over the stone in the gap. */
  const walk = (): ReturnType<typeof roam> =>
    roam(
      world,
      stepHeight,
      { minX: 15, maxX: 43, minZ: FRIENDS_GREEN.minZ - 0.5, maxZ: 4 },
      { x: 18, y: 0, z: LANE_GAP.z },
    );
  /** Wherever one lives in such a house: what is done there, and how high one stands. */
  const spotsOf = ({ places, meal }: Homestead): [name: string, x: number, z: number][] => [
    ['bed', places.bed.out.x, places.bed.out.z],
    ['wardrobe', places.wardrobe.x, places.wardrobe.z],
    ...FURNISHING_SPOTS.map((spot): [string, number, number] => {
      const { stand } = places.furnishings[spot];
      return [spot, stand.x, stand.z];
    }),
    ...meal.stools
      .slice(0, 1)
      .map(({ x, z, table }): [string, number, number] => [
        'table',
        x + (x - table.x) * 0.9,
        z + (z - table.z) * 0.9,
      ]),
  ];

  it('has a house for each of seven, and one by the gate; none looks like the next', () => {
    expect(homesteads.map(({ id }) => id)).toEqual(HOME_PLANS.map(({ id }) => id));
    expect(lane).toHaveLength(7);
    for (const [index, { house, fence }] of FRIEND_COMPOUNDS.entries()) {
      const next = FRIEND_COMPOUNDS[index + 1];
      if (!next) continue;
      expect(house.model, String(index)).not.toBe(next.house.model);
      expect(house.wall, String(index)).not.toBe(next.house.wall);
      expect(fence, String(index)).not.toBe(next.fence);
    }
    const outsides = FRIEND_COMPOUNDS.map(({ house: { model, wall, paint } }) =>
      [model, wall, paint].join(),
    );
    expect(new Set(outsides).size).toBe(7);
  });

  it('has one and the same plan in all of them, wherever they stand', () => {
    const measures = ({ places, meal, family }: (typeof HOME_PLANS)[number]): number[] => {
      const { yard, bed, wardrobe, shelf, garden, puppy } = places;
      const spots = [bed, bed.out, wardrobe, shelf, ...garden.beds, puppy.nest, puppy.bowl];
      return [...spots, ...meal.stools, family.mother, ...family.beds].map(({ x, z }) =>
        Number(Math.hypot(x - yard.x, z - yard.z).toFixed(4)),
      );
    };
    const [first, ...others] = HOME_PLANS.map(measures);
    for (const other of others) expect(other).toEqual(first);
  });

  it('is reached on foot, with every yard along it, and shut are the houses of nobody', () => {
    const land = walk();
    expect(land.traps).toEqual([]);
    expect(land.reaches(FRIENDS_LANE.x, FRIENDS_LANE.north + 0.6)).toBe(true);
    expect(land.reaches(FRIENDS_LANE.passage, 1)).toBe(true);
    for (const homestead of lane) {
      const { id, places } = homestead;
      const { yard, floor, garden, puppy } = places;
      expect(land.reaches(yard.x, yard.z), id).toBe(true);
      expect(land.reaches(puppy.bowl.x, puppy.bowl.z), id).toBe(true);
      for (const { x, z } of garden.beds) expect(land.reaches(x, z), id).toBe(true);
      for (const [name, x, z] of spotsOf(homestead))
        expect(land.reaches(x, z, floor), `${id} ${name}`).toBe(false);
    }
  });

  it('lets one in wherever somebody lives, to all that there is, and out again', () => {
    for (const homestead of lane) homestead.settle('friend');
    const land = walk();
    expect(land.traps).toEqual([]);
    for (const homestead of lane) {
      const { id, places } = homestead;
      const { floor } = places;
      for (const [name, x, z] of spotsOf(homestead)) {
        expect(land.reaches(x, z, floor), `${id} ${name}`).toBe(true);
        if (name === 'table') continue;
        const y = world.groundHeight(x, z, radius, floor + 0.3);
        expect(world.isCircleFree(x, z, radius, y + 0.1, y + height), `${id} ${name}`).toBe(true);
      }
    }
    for (const homestead of lane) homestead.settle('nobody');
    expect(lane.every(({ body, house }) => !body.stands && !house.open)).toBe(true);
  });

  it('is level and dry, beside the crops, and no dog’s business', () => {
    for (let z = FRIENDS_LANE.north + 0.5; z < -1; z += 1) {
      const x = z > LANE_GAP.z ? FRIENDS_LANE.passage : FRIENDS_LANE.x;
      expect(Math.abs(world.terrainHeight(x, z)), String(z)).toBeLessThan(0.12);
      expect(area.life.cropAt(x, z), String(z)).toBeNull();
    }
    for (const { x, z } of NEIGHBORHOOD_DOGS) expect(isIn(FRIENDS_GROUNDS, x, z)).toBe(false);
    // Nobody of the crowd stands about in there: whoever is met there lives there.
    for (const { people } of NEIGHBORHOOD_FOLK)
      for (const { x, z } of people) expect(isIn(FRIENDS_GROUNDS, x, z)).toBe(false);
    expect(FRIENDS_GROUNDS.minX).toBeGreaterThan(EDGE.east);
  });
});
