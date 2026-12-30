// @vitest-environment jsdom
import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { MISSIONS } from '../../src/data/missions';
import { PLACE_IDS } from '../../src/data/collectibles';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { FAIR_CROSSING } from '../../src/game/world/countryside/southLayout';
import { FAIR_GATE } from '../../src/game/world/neighborhood/buildFairGround';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import {
  FAIR_ACROSS,
  FAIR_LANE,
  NEIGHBORHOOD_FAIR,
} from '../../src/game/world/neighborhood/fairGround';
import { createHomeRoads } from '../../src/game/world/neighborhood/homeRoads';
import { NEIGHBORHOOD_BOUNDS } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { NEIGHBORHOOD_NOTICES } from '../../src/game/world/neighborhood/neighborhoodPlay';
import { FairGrounds } from '../../src/scenes/fair/FairGrounds';
import { createRandom } from '../../src/utils/createRandom';
import { createFakeAssets } from './fakeAssets';
import { createNeighborhoodNav, roam } from './neighborhoodMap';

const { radius, height } = PLAYER_CONFIG;
const { solids, world: byDay, nav } = createNeighborhoodNav();
const { fair } = createNeighborhood(createFakeAssets());
if (!fair) throw new Error('No fair');
const raised = fair.raise();
/** The same, as it is on the evening of a fair. */
const atFair = new CollisionWorld(
  [...solids, ...raised.solids],
  NEIGHBORHOOD_BOUNDS,
  COUNTRY_LANDSCAPE,
);
const { huts, bandHut, hieu, runner, band, mat, sellers, watchers, gates } = NEIGHBORHOOD_FAIR;
const stands = [
  ...[bandHut.foot, hieu, runner, ...sellers],
  ...[...watchers, ...mat.seats, ...mat.makers, ...huts.map(({ foot }) => foot)],
];
const PART = { minX: -58, maxX: -26, minZ: 2, maxZ: 34 } as const;
/** The procession comes over the road from here. */
const BEYOND_ROAD = 5;
const ON_ROAD = { x: FAIR_LANE, y: 0, z: 7 } as const;
const label = ({ x, z }: { readonly x: number; readonly z: number }): string =>
  `${x.toFixed(2)} ${z.toFixed(2)}`;

describe.each([
  ['by day', byDay],
  ['on the evening of a fair', atFair],
])('bãi hội %s', (_, world) => {
  const walked = roam(world, PLAYER_CONFIG.stepHeight, PART, ON_ROAD);

  it('is walked onto from the road and from the communal house', () => {
    for (const gate of gates) expect(walked.reaches(gate.x, gate.z), label(gate)).toBe(true);
    // Inside the walls of the communal house, and on the ground right behind the opening in them.
    expect(walked.reaches(-37.5, FAIR_ACROSS)).toBe(true);
    expect(walked.traps).toEqual([]);
  });

  it('leads to every hut, everybody who works there and every seat', () => {
    for (const { foot } of huts) {
      expect(walked.reaches(foot.x, foot.z), label(foot)).toBe(true);
      expect(world.isCircleFree(foot.x, foot.z, radius, 0.1, height), label(foot)).toBe(true);
    }
    for (const at of stands) {
      expect(world.isCircleFree(at.x, at.z, 0.3, 0.12, height), label(at)).toBe(true);
      // Behind the stalls it is narrow: there is room for the seller, and for nobody as wide as that.
      if (!sellers.some((seller) => seller === at))
        expect(walked.reaches(at.x, at.z), label(at)).toBe(true);
    }
    for (const at of band) {
      const floor = bandHut.floor + 0.02;
      expect(world.isCircleFree(at.x, at.z, 0.3, floor, floor + 1.5), label(at)).toBe(true);
    }
  });

  it('leaves the lane to the procession, and room for those who wait for it', () => {
    const strips = [
      { minX: FAIR_LANE - 1.2, maxX: FAIR_LANE + 1.2, minZ: BEYOND_ROAD, maxZ: 25 },
      { minX: -53.4, maxX: -50.6, minZ: 20.2, maxZ: 21.8 },
    ];
    for (const { minX, maxX, minZ, maxZ } of strips)
      for (let x = minX; x <= maxX + 0.001; x += 0.2)
        for (let z = minZ; z <= maxZ + 0.001; z += 0.2)
          expect(world.isCircleFree(x, z, 0.02, 0.1, 2.2), label({ x, z })).toBe(true);
  });
});

describe('bãi hội', () => {
  it('lies as high as the road all the way over the ditch', () => {
    for (let z = 5; z <= 25; z += 0.25)
      expect(byDay.groundHeight(FAIR_LANE, z, 0.1, 0.6), String(z)).toBeLessThan(0.2);
    expect(FAIR_GATE.width).toBeCloseTo(FAIR_CROSSING.east - FAIR_CROSSING.west);
  });

  it('is out of reach of every dog that chases', () => {
    expect(nav.area.maxZ).toBeLessThan(ON_ROAD.z);
    for (const { x, z } of nav.graph.waypoints)
      expect(Math.hypot(x - FAIR_LANE, z - FAIR_ACROSS)).toBeGreaterThan(20);
  });

  it('is on the ways home: whoever is at a fair gets from there to a door', () => {
    const world = new CollisionWorld(solids, NEIGHBORHOOD_BOUNDS, COUNTRY_LANDSCAPE);
    // The ways are laid out in the morning, before anything is put up.
    const roads = createHomeRoads(world, nav.graph);
    const grounds = new FairGrounds(fair.raise, world);
    grounds.up = true;
    stands.forEach((stand, index) => {
      const trip = roads.leadHome(stand, createRandom(index), () => 0);
      expect(trip, label(stand)).not.toBeNull();
      if (!trip) return;
      const at = { x: 0, z: 0, yaw: 0 };
      // The last steps are those through the door.
      for (let meters = 0; meters < Math.min(trip.way.length - 2, 45); meters += 0.2) {
        trip.way.at(meters, at);
        const y = world.groundHeight(at.x, at.z, 0.1, world.terrainHeight(at.x, at.z) + 0.9);
        const free = world.isCircleFree(at.x, at.z, 0.18, y + 0.45, y + 1.5);
        expect(free, `from ${label(stand)} at ${label(at)}`).toBe(true);
      }
    });
    grounds.dispose();
  });

  it('has nobody else at work or on the way in what stands there', () => {
    for (const { x, z, seed } of NEIGHBORHOOD_FOLK.flatMap((group) => group.people))
      for (const hut of [...huts, bandHut])
        expect(Math.hypot(hut.x - x, hut.z - z), String(seed)).toBeGreaterThan(1.6);
  });

  it('is a place to be found, and has a board that is read from the road', () => {
    expect(PLACE_IDS.at(-1)).toBe('fair-ground');
    const all = MISSIONS.find(({ id }) => id === 'every-corner');
    expect(all?.goal).toEqual({ kind: 'places', count: PLACE_IDS.length });
    const board = NEIGHBORHOOD_NOTICES.find(({ id }) => id === 'fair-board');
    if (!board) throw new Error('No board');
    expect(byDay.isCircleFree(board.x, board.z, radius, 0.1, height)).toBe(true);
    expect(Math.hypot(board.x - FAIR_LANE, board.z - 8)).toBeLessThan(4);
  });
});

describe('what is put up for a fair', () => {
  it('does not stand in anything that is always there', () => {
    expect(raised.solids.length).toBeGreaterThan(15);
    for (const solid of raised.solids) {
      const at = Math.max(solid.minY, 0.1);
      const free = byDay.isCircleFree(solid.x, solid.z, 0.04, at, Math.max(solid.maxY, at + 0.1));
      expect(free, label(solid)).toBe(true);
    }
  });

  it('hangs its lanterns over everybody’s head', () => {
    const rack = mat.middle;
    for (const { x, y, z } of raised.lanterns)
      if (Math.hypot(x - rack.x, z - rack.z) > 2.6)
        expect(y, label({ x, z })).toBeGreaterThan(2.35);
    expect(raised.lanterns.length).toBeGreaterThan(40);
  });

  it('is built when it is first wanted, and is in nobody’s way afterwards', () => {
    let built = 0;
    const world = new CollisionWorld(solids, NEIGHBORHOOD_BOUNDS, COUNTRY_LANDSCAPE);
    const grounds = new FairGrounds(() => {
      built += 1;
      return fair.raise();
    }, world);
    const camera = new PerspectiveCamera();
    const [seller] = sellers;
    const stall = { x: seller?.x ?? 0, z: (seller?.z ?? 0) + 0.52 };
    const isFree = (): boolean => world.isCircleFree(stall.x, stall.z, 0.1, 0.1, height);

    grounds.up = false;
    grounds.setDusk(1);
    grounds.cull(0, camera);
    expect([built, grounds.object.visible, isFree()]).toEqual([0, false, true]);
    grounds.up = true;
    grounds.cull(0, camera);
    expect([built, grounds.object.visible, isFree()]).toEqual([1, true, false]);
    grounds.up = false;
    expect([built, grounds.object.visible, isFree()]).toEqual([1, false, true]);
    grounds.up = true;
    expect([built, grounds.object.visible, isFree()]).toEqual([1, true, false]);
    grounds.dispose();
  });
});
