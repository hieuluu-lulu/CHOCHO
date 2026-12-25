import { describe, expect, it } from 'vitest';
import { RIVER_CONFIG } from '../../src/data/river';
import { Ferry } from '../../src/game/pastimes/Ferry';
import { RiverRoute } from '../../src/game/river/RiverRoute';
import { hullsApart } from '../../src/game/river/hulls';
import { RiverTraffic } from '../../src/game/river/RiverTraffic';
import { RIVER_PLACEMENT } from '../../src/game/world/countryside/riverBerths';
import { insideIslet } from '../../src/game/world/countryside/isletLayout';
import {
  NORTH_WHARF,
  RIVER_TRAFFIC,
  SOUTH_WHARF,
  VILLAGE_WHARF,
} from '../../src/game/world/countryside/riverLayout';
import { MEADOW } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import type { Performer } from '../../src/game/pastimes/Pastime';
import { createRandom } from '../../src/utils/createRandom';
import { Vector3 } from 'three';

const DT = 1 / 60;
const { hull } = RIVER_CONFIG;

const NOBODY: Performer = {
  position: new Vector3(0, 0, 5),
  facing: 0,
  velocity: new Vector3(),
  placeAt() {
    throw new Error('Nobody gets on');
  },
  carry() {
    throw new Error('Nobody is aboard');
  },
} as unknown as Performer;

function launch() {
  const { ferry: placement } = NEIGHBORHOOD_PASTIMES;
  if (!placement) throw new Error('No ferry');
  const cargo = { riding: false, bicycle: null } as unknown as ConstructorParameters<
    typeof Ferry
  >[1];
  const ferry = new Ferry(placement, cargo, { emit: () => undefined, isTight: () => true });
  const traffic = new RiverTraffic(RIVER_PLACEMENT, 7, ferry);
  const step = (): void => {
    ferry.update(DT, NOBODY);
    traffic.update(DT);
    ferry.held = traffic.blocksFerry;
  };
  return { ferry, traffic, step };
}

describe('a way over the river', () => {
  const square = new RiverRoute([
    { x: 0, z: 0 },
    { x: 20, z: 0, berth: true },
    { x: 20, z: 20 },
    { x: 0, z: 20 },
  ]);

  it('is as long as it looks, and goes round and round', () => {
    expect(square.length).toBeGreaterThan(72);
    expect(square.length).toBeLessThan(92);
    const [a, b] = [
      { x: 0, z: 0 },
      { x: 0, z: 0 },
    ];
    for (let along = 0; along < square.length; along += 1) {
      square.at(along, a);
      square.at(along + 1, b);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.93);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(1.03);
      square.at(along + square.length, b);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(1e-6);
    }
  });

  it('knows where its landing is', () => {
    const [berth = NaN] = square.berths;
    const at = { x: 0, z: 0 };
    square.at(berth, at);
    expect(Math.hypot(at.x - 20, at.z)).toBeLessThan(0.02);
  });
});

describe('the boats of the river', () => {
  it('stay on the water, clear of both banks and of every wharf', () => {
    const ways = RIVER_TRAFFIC.routes.flatMap(({ id, nodes, tour }) => [
      { id, nodes },
      ...(tour ? [{ id: `${id} tour`, nodes: tour }] : []),
    ]);
    expect(ways).toHaveLength(7);
    for (const plan of ways) {
      const route = new RiverRoute(plan.nodes);
      const at = { x: 0, z: 0 };
      for (let along = 0; along < route.length; along += 0.5) {
        route.at(along, at);
        expect(at.x, `${plan.id} at ${String(at.z)}`).toBeLessThan(MEADOW.west - 5);
        expect(insideIslet(at.x, at.z), `${plan.id} at ${String(at.z)}`).toBeLessThan(-4);
        for (const { x, z, reach, length, depth } of [VILLAGE_WHARF, NORTH_WHARF, SOUTH_WHARF]) {
          const out = Math.abs(at.x - x);
          const beside = Math.abs(at.z - z) < length / 2;
          if (beside) expect(out).toBeGreaterThan(reach + depth + 0.85);
        }
      }
    }
  });

  it.each([
    ['', { least: 1800, idle: 0.15 }, () => undefined],
    // Three friends get into one boat after another, and row along whenever they feel like it.
    [
      ' with passengers in a hurry',
      // Whoever is taken for a turn keeps coming back to the same wharf, in the way of the rest.
      { least: 1200, idle: 0.35 },
      ({ boats }: RiverTraffic, random: () => number) => {
        for (const boat of boats) {
          if (boat.plan.craft !== 'market') continue;
          if (boat.moored && random() < 0.002)
            boat.boarded = !boat.boarded && boats.filter(({ boarded }) => boarded).length < 3;
          if (boat.boarded && !boat.moored && random() < 0.03) boat.rush();
        }
      },
    ],
  ])(
    'go round for half an hour without ever touching each other or the ferry%s',
    (_, { least, idle }, bustle) => {
      const { ferry, traffic, step } = launch();
      const { boats } = traffic;
      const random = createRandom(5);
      let [closest, toFerry, waiting] = [Infinity, Infinity, 0];
      let what = '';
      const liner = { x: 0, z: 0, yaw: 0, half: hull.ferry };
      for (let i = 0; i < 1800 / DT; i += 1) {
        bustle(traffic, random);
        step();
        if (i % 12 !== 0) continue;
        [liner.x, liner.z, liner.yaw] = [ferry.position.x, ferry.position.z, ferry.headingAt(1)];
        const hulls = boats.map(({ x, z, yaw }) => ({ x, z, yaw, half: hull.boat }));
        hulls.forEach((mine, index) => {
          if (boats[index]?.yields === true) waiting += 1;
          toFerry = Math.min(toFerry, hullsApart(mine, liner));
          for (const other of hulls.slice(index + 1)) {
            const apart = hullsApart(mine, other);
            if (apart >= closest) continue;
            closest = apart;
            what = `${String(i * DT)} ${boats[index]?.plan.route ?? ''} ${JSON.stringify(mine)} ${JSON.stringify(other)}`;
          }
        });
      }
      // The beam of two boats, and that of a boat and the ferry.
      expect(closest, what).toBeGreaterThan(1.56);
      expect(toFerry).toBeGreaterThan(1.73);
      // They keep going: whoever trades puts in again and again, and nobody waits all day.
      for (const { plan, calls, gone } of boats) {
        expect(gone, plan.route).toBeGreaterThan(least);
        if (plan.craft === 'market') expect(calls, plan.route).toBeGreaterThan(6);
      }
      expect(waiting / ((1800 / DT / 12) * boats.length)).toBeLessThan(idle);
    },
    60000,
  );

  it('lies at a landing alongside, and rows on after a while', () => {
    const { traffic, step } = launch();
    const seen = new Set<string>();
    for (let i = 0; i < 400 / DT; i += 1) {
      step();
      for (const boat of traffic.boats) {
        if (!boat.moored) continue;
        // Its side to the wharf: it points up or down the river.
        expect(Math.abs(Math.sin(boat.yaw))).toBeLessThan(0.3);
        seen.add(`${boat.plan.route}-${String(Math.round(boat.x))}-${String(Math.round(boat.z))}`);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
  }, 30000);

  it('moves without a jump, however it turns', () => {
    const { traffic, step } = launch();
    for (let i = 0; i < 240 / DT; i += 1) {
      step();
      for (const { x, z, yaw, previousX, previousZ, previousYaw } of traffic.boats) {
        expect(Math.hypot(x - previousX, z - previousZ)).toBeLessThan(0.12);
        expect(Math.abs(yaw - previousYaw)).toBeLessThan(0.05);
      }
    }
  }, 30000);

  it('waves back at whoever waves from close by', () => {
    const { traffic } = launch();
    const [boat, ...others] = traffic.boats;
    if (!boat) throw new Error('No boat');
    traffic.hail(boat.x + 3, boat.z);
    expect(boat.greeting).toBeGreaterThan(1);
    expect(others.filter(({ greeting }) => greeting > 0).length).toBeLessThan(3);
  });
});
