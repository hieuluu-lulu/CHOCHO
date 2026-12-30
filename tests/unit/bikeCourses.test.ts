import { describe, expect, it } from 'vitest';
import {
  COURSE_IDS,
  courseOf,
  figureAt,
  follow,
  gateAt,
  gatesOf,
  pointOn,
  START_LINE,
} from '../../shared/bikeCourses';
import { Bicycle } from '../../src/game/entities/Bicycle/Bicycle';
import { BIKE_GROUND } from '../../src/game/world/neighborhood/bikeGround';
import { actionsWith } from './actionsWith';
import { createNeighborhoodNav } from './neighborhoodMap';

const { world } = createNeighborhoodNav();
const STEP = 1 / 60;

/** Rides a course on the real map, always towards a point a little ahead. */
function ride(id: (typeof COURSE_IDS)[number], sprint: boolean) {
  const course = courseOf(id);
  const point = { x: 0, z: 0, yaw: 0 };
  const bicycle = new Bicycle(world, { ...pointOn(course, 0, 0, point) });
  bicycle.mount();
  const found = { gone: 0, aside: 0 };
  const result = { time: 0, crashes: 0, widest: 0, gates: 0 };
  let gone = 0;
  while (result.time < 400 && gone < course.length - 0.5) {
    pointOn(course, gone + 1.6 + bicycle.speed * 0.42, 0, point);
    const [dx, dz] = [point.x - bicycle.position.x, point.z - bicycle.position.z];
    const amount =
      Math.min(1, figureAt(course, 'limits', gone + 1) / (sprint ? 9 : 5.6)) /
      (Math.hypot(dx, dz) || 1);
    bicycle.step(STEP, actionsWith({ moveX: dx * amount, moveY: -dz * amount, sprint }), 0);
    if (bicycle.crashed) result.crashes += 1;
    result.time += STEP;
    follow(course, bicycle.position.x, bicycle.position.z, gone - 1, gone + 4, found);
    gone = Math.max(gone, found.gone);
    result.widest = Math.max(result.widest, Math.abs(found.aside));
    while (result.gates < gatesOf(course) && gone >= gateAt(course, result.gates) - 0.5)
      result.gates += 1;
  }
  return result;
}

describe('the courses of the bicycle race', () => {
  it('start at the line and come back to it', () => {
    for (const id of COURSE_IDS) {
      const course = courseOf(id);
      const point = { x: 0, z: 0, yaw: 0 };
      for (const gone of [0, course.lap]) {
        pointOn(course, gone, 0, point);
        expect(Math.hypot(point.x - START_LINE.x, point.z - START_LINE.z)).toBeLessThan(0.2);
      }
      expect(gateAt(course, gatesOf(course) - 1)).toBeCloseTo(course.length);
    }
  });

  it('keep off everything that stands in the village, all along the middle of the road', () => {
    const point = { x: 0, z: 0, yaw: 0 };
    for (const id of COURSE_IDS) {
      const course = courseOf(id);
      let floor = world.terrainHeight(START_LINE.x, START_LINE.z);
      for (let gone = 0; gone < course.lap; gone += 0.5) {
        pointOn(course, gone, 0, point);
        // Followed as whoever rides there does it: up a ramp, and over the bridge, not under it.
        floor = world.groundHeight(point.x, point.z, 0.3, floor + 0.6);
        expect(world.isCircleFree(point.x, point.z, 0.35, floor + 0.32, floor + 1.6)).toBe(true);
      }
    }
  });

  it.each(COURSE_IDS)('can be ridden to the end without a fall: %s', (id) => {
    const course = courseOf(id);
    for (const sprint of [true, false]) {
      const { crashes, widest, gates } = ride(id, sprint);
      expect(crashes).toBe(0);
      expect(gates).toBe(gatesOf(course));
      // Whoever aims at the middle stays on the road, or on the edge of it.
      expect(widest).toBeLessThan(2);
    }
  });

  it('take a minute and a half to two, three to four for the long one, and a minute at least', () => {
    const [usual, long, short] = COURSE_IDS.map((id) => ride(id, false).time);
    expect(usual).toBeGreaterThan(90);
    expect(usual).toBeLessThan(135);
    expect(long).toBeGreaterThan(150);
    expect(long).toBeLessThan(240);
    expect(short).toBeGreaterThan(45);
    expect(short).toBeLessThan(75);
  });

  it('have onlookers who stand on dry ground beside the road, not on it and not in anything', () => {
    for (const id of COURSE_IDS)
      for (const { x, z, gone } of BIKE_GROUND.roadside[id]) {
        const y = world.groundHeight(x, z, 0.2, world.terrainHeight(x, z) + 0.9);
        expect(world.isMire({ x, y, z }), `${id} ${String(gone)}`).toBe(false);
        expect(world.isCircleFree(x, z, 0.28, y + 0.4, y + 1.5), `${id} ${String(gone)}`).toBe(
          true,
        );
      }
  });
});
