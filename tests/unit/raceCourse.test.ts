import { describe, expect, it } from 'vitest';
import { RACE_RULES, RACE_SIDES, type RaceSide } from '../../shared/boatRace';
import { RACE_BOAT } from '../../src/data/race';
import { RaceCourse, onBoard, type BoatSpot } from '../../src/game/pastimes/race/raceCourse';
import { RiverRoute } from '../../src/game/river/RiverRoute';
import {
  isRiver,
  RIVER_BERTHS,
  RIVER_PLACEMENT,
} from '../../src/game/world/countryside/riverBerths';
import { RIVER_TRAFFIC } from '../../src/game/world/countryside/riverLayout';
import { LANDING } from '../../src/game/world/neighborhood/buildRiverside';
import { MEADOW } from '../../src/game/world/neighborhood/layout';
import { RACE_GROUND, RACE_PIER, RACE_POLES } from '../../src/game/world/neighborhood/raceGround';

const course = new RaceCourse(RACE_GROUND);
const spot = (): BoatSpot => ({ x: 0, z: 0, yaw: 0 });
const STEP = 0.25;
/** How far a blade reaches over the side. */
const BLADE = 0.75;

/** Every place that a boat comes past, from the pier until it is home. */
function* along(side: RaceSide): Generator<{ rowed: number; at: BoatSpot }> {
  for (let rowed = -course.berth; rowed <= course.loop; rowed += STEP)
    yield { rowed, at: course.at(side, rowed, spot()) };
}

/** Points round a hull, `more` meters outside of it. */
function rim(at: BoatSpot, more = 0): { x: number; z: number }[] {
  const { beam, bow, stern } = RACE_BOAT;
  const out: { x: number; z: number }[] = [];
  for (let share = 0; share <= 1; share += 0.125)
    for (const side of [-1, 1]) {
      const spread = Math.sin(Math.PI * (0.06 + share * 0.88));
      const point = { x: 0, z: 0 };
      const inside = {
        x: side * (beam * spread + more),
        z: -bow - more + share * (bow + stern + more * 2),
      };
      onBoard(at, inside, point);
      out.push(point);
    }
  return out;
}

const apart = (a: { x: number; z: number }, b: { x: number; z: number }): number =>
  Math.hypot(a.x - b.x, a.z - b.z);

describe('the course of the boat race', () => {
  it('is as long as the rules say, and ends where it began', () => {
    expect(course.finish).toBeCloseTo(RACE_RULES.distance, 1);
    for (const side of RACE_SIDES) {
      const [start, end, bow] = [
        course.at(side, 0, spot()),
        course.at(side, course.loop, spot()),
        spot(),
      ];
      expect(apart(start, end)).toBeLessThan(0.05);
      expect(end.yaw).toBeCloseTo(Math.PI * 2, 1);
      // At the start and at the finish the bow is over the line.
      onBoard(start, { x: 0, z: -RACE_BOAT.bow }, bow);
      expect(bow.z).toBeCloseTo(RACE_GROUND.line, 1);
      onBoard(course.at(side, course.finish, spot()), { x: 0, z: -RACE_BOAT.bow }, bow);
      expect(bow.z).toBeCloseTo(RACE_GROUND.line, 1);
    }
  });

  it('goes smoothly: no boat jumps or spins, and it is slower round the post', () => {
    for (const side of RACE_SIDES) {
      let last: BoatSpot | null = null;
      for (const { rowed, at } of along(side)) {
        if (last) {
          const way = apart(at, last);
          expect(way).toBeLessThan(STEP * 1.05);
          expect(way).toBeGreaterThan(STEP * 0.35);
          // A boat of eight at full speed, four meters in a second.
          expect(Math.abs(at.yaw - last.yaw) / (STEP / 4), String(rowed)).toBeLessThan(2.4);
        }
        last = at;
      }
      const [from, to] = course.turn;
      expect(to - from).toBeGreaterThan(10);
    }
  });

  it('takes each boat round its own post, and neither into anything', () => {
    for (const side of RACE_SIDES) {
      const { post } = RACE_GROUND.lanes[side];
      let nearest = Infinity;
      for (const { at } of along(side))
        for (const point of rim(at)) nearest = Math.min(nearest, apart(point, post));
      expect(nearest).toBeGreaterThan(1);
      expect(nearest).toBeLessThan(1.6);
    }
  });

  it('keeps the two boats, their blades and the poles between them apart', () => {
    let closest = Infinity;
    const theirs = [...along(1)].flatMap(({ at }) => rim(at));
    for (const { at } of along(0))
      for (const point of rim(at))
        for (const other of theirs) closest = Math.min(closest, apart(point, other));
    // Even if both go round their posts at once, whoever is ahead.
    expect(closest).toBeGreaterThan(0.35);
    const { rows, from, to, every } = RACE_POLES;
    for (const side of RACE_SIDES)
      for (const { at } of along(side))
        for (const point of rim(at, BLADE))
          for (const x of rows)
            for (let z: number = from; z >= to; z -= every)
              expect(apart(point, { x, z })).toBeGreaterThan(0.3);
  });

  it('leaves the quays alone once a boat has set out', () => {
    for (const side of RACE_SIDES) {
      const { quay } = RACE_GROUND.lanes[side];
      const half = RACE_PIER.quay.width / 2;
      for (const { rowed, at } of along(side))
        for (const { x, z } of rim(at)) {
          expect(z, String(rowed)).toBeLessThan(RACE_PIER.z - RACE_PIER.width / 2 - 0.1);
          for (const lane of RACE_SIDES) {
            const other = lane === side ? quay : RACE_GROUND.lanes[lane].quay;
            const beside = z > other.to && z < other.from;
            if (beside) expect(Math.abs(x - other.x)).toBeGreaterThan(half);
          }
        }
    }
  });
});

describe('the race and the rest of the river', () => {
  it('is all on the water, off the bank and clear of every wharf', () => {
    for (const side of RACE_SIDES)
      for (const { rowed, at } of along(side)) {
        expect(isRiver(at.x, at.z), `${String(side)} at ${String(rowed)}`).toBe(true);
        for (const { x } of rim(at)) expect(x).toBeLessThan(MEADOW.west - 2);
      }
  });

  it('never comes near a boat that goes about on the river, nor the ferry', () => {
    const sweep = RACE_SIDES.flatMap((side) => [...along(side)].flatMap(({ at }) => rim(at)));
    const pier = Array.from({ length: 16 }, (_, index) => ({
      x: MEADOW.west + ((RACE_PIER.end - MEADOW.west) * index) / 15,
      z: RACE_PIER.z + RACE_PIER.width / 2,
    }));
    for (const plan of RIVER_TRAFFIC.routes) {
      const route = new RiverRoute(plan.nodes);
      const half = plan.id === 'sailing' ? 0.88 : 0.78;
      let [closest, toPier] = [Infinity, Infinity];
      const at = { x: 0, z: 0 };
      for (let far = 0; far < route.length; far += 0.5) {
        route.at(far, at);
        for (const point of sweep) closest = Math.min(closest, apart(at, point) - half);
        for (const point of pier) toPier = Math.min(toPier, apart(at, point) - half);
      }
      expect(closest, plan.id).toBeGreaterThan(3.5);
      expect(toPier, plan.id).toBeGreaterThan(3);
    }
    for (const { x, z } of sweep) {
      expect(LANDING.z - z).toBeGreaterThan(35);
      for (const { boat } of RIVER_BERTHS) expect(apart(boat, { x, z })).toBeGreaterThan(15);
    }
  });

  it('is no water for a boat that has been called', () => {
    const { isWater } = RIVER_PLACEMENT.chart;
    for (const side of RACE_SIDES)
      for (const { at } of along(side))
        for (const { x, z } of rim(at)) expect(isWater(x, z)).toBe(false);
    // The rest of the river still is.
    expect(isWater(-90, -20)).toBe(true);
    expect(isWater(-107, -60)).toBe(true);
  });
});
