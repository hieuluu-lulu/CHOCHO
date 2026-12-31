import { describe, expect, it } from 'vitest';
import { BICYCLE_CONFIG } from '../../src/data/bicycle';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { Bicycle } from '../../src/game/entities/Bicycle/Bicycle';
import { MIRE_DEPTH } from '../../src/game/physics/Terrain';
import { DOG_YARD_GROUNDS } from '../../src/game/world/countryside/dogYardLayout';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { CLASSROOMS, HALL, SCHOOL_DRUM } from '../../src/game/world/countryside/civicLayout';
import { LAKE_PAVILION } from '../../src/game/world/countryside/buildEast';
import { HILL_TOP, PAGODA, PLANK_BRIDGE } from '../../src/game/world/countryside/eastLayout';
import {
  FRIENDS_GREEN,
  FRIENDS_LANE,
  FRIENDS_YARDS,
} from '../../src/game/world/countryside/friendsLaneLayout';
import {
  GUANYIN_POND,
  HALL_SPOT,
  PAGODA_RITES,
} from '../../src/game/world/countryside/pagodaLayout';
import {
  BACK_GAP,
  BRIDGE,
  COUNTRY,
  FARMS,
  KILN_YARD,
  MOUND,
  PASTURE,
} from '../../src/game/world/countryside/layout';
import { GROVE, GROVE_BRIDGE, GROVE_WALK } from '../../src/game/world/countryside/groveLayout';
import { BAY } from '../../src/game/world/countryside/seaLayout';
import { EDGE } from '../../src/game/world/neighborhood/layout';
import { HOME_PLANS } from '../../src/game/world/neighborhood/homePlans';
import { contains } from '../../src/game/world/paddy/paddyPlots';
import type { Station } from '../../src/game/world/terrain/Way';
import { actionsWith } from './actionsWith';
import { createNeighborhoodNav, HOP, roam } from './neighborhoodMap';

const DT = 1 / 60;
const { world, solids } = createNeighborhoodNav();
const wayOf = (id: string): readonly Station[] => {
  const index = COUNTRY_LANDSCAPE.plan.ways.findIndex((way) => way.id === id);
  return COUNTRY_LANDSCAPE.stations[index] ?? [];
};
/** The whole way round: up the west side, over the bridge, down the east side. */
const LOOP = [...wayOf('west'), ...wayOf('east')];

/** Rides a bicycle along some stations, like somebody who looks a little ahead. */
function ride(stations: readonly Station[], sprint: boolean) {
  const [start, next] = stations;
  if (!start || !next) throw new Error('no way to ride');
  const bicycle = new Bicycle(world, { x: start.x, z: start.z, yaw: headingTo(start, next) });
  bicycle.mount();
  let target = 1;
  let seconds = 0;
  let crashes = 0;
  let fastest = 0;
  let offRoad = 0;
  while (target < stations.length && seconds < 300) {
    const { x, z } = bicycle.position;
    let goal = stations[target];
    while (goal && Math.hypot(goal.x - x, goal.z - z) < 5) {
      target += 1;
      goal = stations[target];
    }
    if (!goal) break;
    bicycle.step(DT, actionsWith({ moveY: 1, sprint }), headingTo({ x, z }, goal));
    seconds += DT;
    if (bicycle.crashed) crashes += 1;
    fastest = Math.max(fastest, bicycle.speed);
    if (world.isMire(bicycle.position)) offRoad += DT;
  }
  return { seconds, crashes, fastest, offRoad, bicycle, done: target >= stations.length };
}

function headingTo(from: { x: number; z: number }, to: { x: number; z: number }): number {
  return Math.atan2(from.x - to.x, from.z - to.z);
}

describe('the way round the fields', () => {
  it('is long, and joins up at the bridge', () => {
    let length = 0;
    LOOP.forEach((station, index) => {
      const before = LOOP[index - 1];
      if (before) length += Math.hypot(station.x - before.x, station.z - before.z);
    });
    // With the 134 m of dike road between its two ends that is a loop of 600 m.
    expect(length).toBeGreaterThan(460);
    const [west, east] = [wayOf('west').at(-1), wayOf('east')[0]];
    expect((east?.x ?? 0) - (west?.x ?? 0)).toBeCloseTo(BRIDGE.length - 0.2, 5);
  });

  it.each([
    ['at an easy pace', false],
    ['at full speed', true],
  ])('can be ridden from end to end %s, without a crash', (_name, sprint) => {
    const { done, crashes, offRoad, seconds } = ride(LOOP, sprint);
    expect(done).toBe(true);
    expect(crashes).toBe(0);
    expect(offRoad).toBe(0);
    expect(seconds).toBeLessThan(sprint ? 75 : 120);
  });

  it('can be ridden the other way round as well', () => {
    const { done, crashes } = ride([...LOOP].reverse(), true);
    expect(done).toBe(true);
    expect(crashes).toBe(0);
  });

  it.each([
    ['over the tea hill to the dike road', ['to-hill', 'hill']],
    ['round the lake', ['lake']],
    ['through the middle of the fields', ['middle']],
  ])('has a way %s that can be ridden both ways', (_name, ids) => {
    const stations = ids.flatMap((id) => [...wayOf(id)]);
    for (const way of [stations, [...stations].reverse()]) {
      const { done, crashes, offRoad } = ride(way, true);
      expect(done).toBe(true);
      expect(crashes).toBe(0);
      expect(offRoad).toBe(0);
    }
  });

  it('climbs a hill that is cut away where the way runs round it', () => {
    const hill = wayOf('hill');
    expect(Math.max(...hill.map(({ y }) => y))).toBeGreaterThan(11);
    for (const { x, y, z, alongX, alongZ } of hill) {
      if (Math.hypot(x - PLANK_BRIDGE.x, z - PLANK_BRIDGE.z) < 6) continue;
      for (const side of [-1.5, 0, 1.5]) {
        const land = COUNTRY_LANDSCAPE.heightAt(x - alongZ * side, z + alongX * side);
        expect(Math.abs(land - y), `${x.toFixed(0)},${z.toFixed(0)}`).toBeLessThan(0.45);
      }
    }
  });

  it('runs up onto a dyke that is well above the river, and flies down from it', () => {
    const dyke = wayOf('west').filter(({ y }) => y > 3);
    expect(dyke.length).toBeGreaterThan(25);
    const top = wayOf('west').findIndex(({ x, z }) => Math.hypot(x + 65, z + 147) < 3);
    const down = ride(wayOf('west').slice(top, top + 20), true);
    expect(down.fastest).toBeGreaterThan(BICYCLE_CONFIG.sprintSpeed + 1.5);
    expect(down.fastest).toBeLessThanOrEqual(BICYCLE_CONFIG.topSpeed);
    // The same slope the other way is work.
    const up = ride(
      wayOf('west')
        .slice(top, top + 20)
        .reverse(),
      true,
    );
    expect(up.seconds).toBeGreaterThan(down.seconds * 1.3);
  });

  it('leaves its surface free: nothing solid stands on it', () => {
    const { radius, height } = PLAYER_CONFIG;
    const blocked = COUNTRY_LANDSCAPE.stations.flatMap((stations, index) => {
      const way = COUNTRY_LANDSCAPE.plan.ways[index];
      if (!way) return [];
      // A bridge is narrower than the way that leads up to it.
      const open = stations.filter(({ x, z }) =>
        [BRIDGE, PLANK_BRIDGE, GROVE_BRIDGE, GROVE_WALK].every(
          (bridge) => Math.hypot(x - bridge.x, z - bridge.z) > 5.5,
        ),
      );
      return open.flatMap(({ x, y, z, alongX, alongZ }) =>
        [-0.75, -0.4, 0, 0.4, 0.75].flatMap((share) => {
          const side = share * (way.width / 2);
          const [atX, atZ] = [x - alongZ * side, z + alongX * side];
          const free = world.isCircleFree(atX, atZ, radius, y + 0.3, y + height);
          return free ? [] : [`${way.id} ${atX.toFixed(1)},${atZ.toFixed(1)}`];
        }),
      );
    });
    expect(blocked).toEqual([]);
  });
});

describe('the fields', () => {
  const country = { minX: COUNTRY.west, maxX: COUNTRY.east, minZ: COUNTRY.north, maxZ: 3.2 };
  const walking = roam(world, PLAYER_CONFIG.stepHeight);

  it('are reached from the hamlet, by either end of the way round and by the path', () => {
    const stoodAt = (x: number, z: number): boolean =>
      walking.spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < 0.6);
    for (const [x, z] of [
      [BACK_GAP.x, EDGE.north - 3],
      [-20, -157],
      [KILN_YARD.maxX - 6, KILN_YARD.maxZ - 6],
      [(PASTURE.minX + PASTURE.maxX) / 2, PASTURE.minZ + 3],
      [BRIDGE.x, BRIDGE.z],
      [FARMS.maxX - 20, -82.4],
      [MOUND.x + 4, MOUND.z],
      [-72.4, -166],
      [GROVE_WALK.x, GROVE_WALK.z],
      // Up the lane of the friends to the green at its end, and in through the last gate.
      [FRIENDS_LANE.x, -60],
      [27.5, FRIENDS_GREEN.maxZ - 2],
      [28.4, FRIENDS_GREEN.maxZ + 3],
      // Behind their houses, on the path along the gates of their yards.
      [FRIENDS_YARDS.maxX, -58],
      [HALL.x, HALL.z + 5],
      [SCHOOL_DRUM.x, SCHOOL_DRUM.z + 1.4],
      [CLASSROOMS.x, CLASSROOMS.z + 3.6],
      [HILL_TOP.x, HILL_TOP.z - 4],
      [LAKE_PAVILION.x, LAKE_PAVILION.z],
      [PAGODA.maxX - 12, -47],
      // Up the steps of the pagoda to every place of a rite, and round to the tower.
      ...PAGODA_RITES.map(({ x, z }) => [x, z] as const),
      [HALL_SPOT.x + 1, PAGODA.minZ + 3],
      [GUANYIN_POND.x, GUANYIN_POND.z + 4.4],
      [215, -40],
      [246, -160],
    ] as const) {
      expect(stoodAt(x, z), `${String(x)},${String(z)}`).toBe(true);
    }
  });

  it('are closed: whoever wades about in them stays between the river and the canals', () => {
    const far = walking.spots.filter(
      ({ x, z }) =>
        z < EDGE.north - 1 &&
        // East of the canal lies the beach, which `sea.test.ts` walks along.
        !(x > country.maxX && z > BAY.north) &&
        // And beyond the northern canal the wood of the egrets: see `grove.test.ts`.
        !(z < country.minZ && x < GROVE.maxX && x > GROVE.minX && z > GROVE.minZ) &&
        (x < country.minX || x > country.maxX || z < country.minZ || z > country.maxZ),
    );
    expect(far).toEqual([]);
    expect(walking.traps).toEqual([]);
  });

  it('have solids that are low enough to stand on or too tall to climb', () => {
    const odd = solids.filter(({ x, z, minY, maxY }) => {
      if (z > EDGE.north - 1) return false;
      // Wardrobes and cupboards stand under the roofs of the houses along the lane of the friends.
      if (HOME_PLANS.some(({ places }) => contains(places.room, x, z))) return false;
      const top = maxY - Math.max(world.terrainHeight(x, z), 0);
      const isRail =
        (Math.abs(z - BRIDGE.z) < 2 && Math.abs(x - BRIDGE.x) < 5) ||
        (Math.abs(z - PLANK_BRIDGE.z) < 2 && Math.abs(x - PLANK_BRIDGE.x) < 5) ||
        (Math.abs(x - GROVE_BRIDGE.x) < 2 && Math.abs(z - GROVE_BRIDGE.z) < 5);
      return minY < 1 && !isRail && top > HOP + 0.1 && top < 2.2;
    });
    expect(odd).toEqual([]);
  });

  it('are deep in the plots and dry on the bunds between them', () => {
    let [mire, dry] = [0, 0];
    for (let x = -58; x < 54; x += 0.7) {
      for (let z = -108; z < -52; z += 0.7) {
        // Among them stands a house in its yard: see `dogYard.test.ts`. And seven more have theirs
        // at the edge of them: see `backyards.test.ts`.
        if (contains(DOG_YARD_GROUNDS, x, z) || contains(FRIENDS_YARDS, x, z)) continue;
        if (COUNTRY_LANDSCAPE.heightAt(x, z) < MIRE_DEPTH) mire += 1;
        else dry += 1;
      }
    }
    expect(mire / (mire + dry)).toBeGreaterThan(0.57);
    expect(dry / (mire + dry)).toBeGreaterThan(0.1);
  });

  it('bog a bicycle down', () => {
    // Straight out into the paddies east of the west road.
    const bicycle = new Bicycle(world, { x: -30, z: -56, yaw: 0 });
    bicycle.mount();
    let slowest = Infinity;
    for (let step = 0; step < 240; step += 1) {
      bicycle.step(DT, actionsWith({ moveY: 1, sprint: true }), 0);
      if (step > 120 && world.isMire(bicycle.position)) slowest = Math.min(slowest, bicycle.speed);
    }
    expect(slowest).toBeLessThan(BICYCLE_CONFIG.sprintSpeed * 0.3);
  });
});
