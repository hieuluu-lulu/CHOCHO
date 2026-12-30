import { describe, expect, it } from 'vitest';
import { FAIR_HOURS, FAIR_CONFIG } from '../../src/data/fair';
import {
  awayFromLine,
  createWalkSpot,
  headAt,
  isBeside,
  LanternWay,
  LINES_UP,
  MARCHERS,
  metersOf,
  placeOf,
  walkTime,
} from '../../src/game/pastimes/fair/lanternWalk';
import { TET_FOLK, TROUPE } from '../../src/data/tet';
import { NEIGHBORHOOD_FAIR } from '../../src/game/world/neighborhood/fairGround';
import { DITCH } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { createNeighborhoodNav } from './neighborhoodMap';

const { parade, hieu, watchers, sellers, mat, huts } = NEIGHBORHOOD_FAIR;
const way = new LanternWay(parade.corners);
const [from, to] = FAIR_HOURS.parade;
const LASTS = to - from;

describe('the way of the procession', () => {
  it('goes round the village and back to the ground, before it is time to go home', () => {
    const [first, last] = [way.at(0, createWalkSpot()), way.at(way.length, createWalkSpot())];
    expect(first.x).toBeCloseTo(hieu.x, 5);
    expect(last.x).toBeCloseTo(hieu.x, 1);
    // The last of them is back while it is still told as going on.
    for (const marcher of MARCHERS)
      expect(metersOf(way, marcher, LASTS), String(marcher.seed)).toBeGreaterThan(way.length - 0.5);
    expect(headAt(LASTS - 12)).toBeLessThan(way.length + 6);
    // Through the gate, and round the banyan.
    const been = (x: number, z: number): boolean =>
      Array.from({ length: Math.floor(way.length) }, (_, meters) =>
        way.at(meters, createWalkSpot()),
      ).some((spot) => Math.hypot(spot.x - x, spot.z - z) < 1.2);
    expect([been(0, 0), been(-30, 6.9), been(-11.5, -27), been(-4.5, -27)]).toEqual(
      Array.from({ length: 4 }, () => true),
    );
  });

  it('is free for all of them, wherever they are', () => {
    const { world } = createNeighborhoodNav();
    const spot = createWalkSpot();
    for (const marcher of MARCHERS)
      for (let seconds = -LINES_UP; seconds < LASTS; seconds += 0.25) {
        const { x, z } = placeOf(way, marcher, seconds, spot);
        // Over the ditch lie the slabs of the ground's own way in.
        if (z > DITCH.north - 0.5 && z < DITCH.south + 0.5) continue;
        const land = world.terrainHeight(x, z);
        const label = `${String(marcher.seed)} at ${x.toFixed(1)} ${z.toFixed(1)}`;
        expect(world.isCircleFree(x, z, 0.3, land + 0.3, land + 1.4), label).toBe(true);
      }
  });

  it('begins and ends where there is room to wait', () => {
    const { world } = createNeighborhoodNav();
    const { stands } = parade;
    expect(stands.length).toBe(MARCHERS.length);
    const others = [
      ...watchers,
      ...sellers,
      ...mat.seats,
      ...mat.makers,
      ...huts.map((hut) => hut.foot),
    ];
    stands.forEach((stand, index) => {
      const label = `stand ${String(index)}`;
      expect(world.isCircleFree(stand.x, stand.z, 0.3, 0.3, 1.4), label).toBe(true);
      for (const other of [...stands.slice(index + 1), ...others])
        expect(Math.hypot(other.x - stand.x, other.z - stand.z), label).toBeGreaterThan(0.7);
    });
  });
});

describe('the procession', () => {
  it('is in the same place for all who look at the same hour', () => {
    const again = new LanternWay(parade.corners);
    for (const seconds of [-3, 0, 14.5, 60, 101.25])
      for (const marcher of MARCHERS)
        expect(placeOf(again, marcher, seconds, createWalkSpot())).toEqual(
          placeOf(way, marcher, seconds, createWalkSpot()),
        );
    expect(walkTime(true, from + 20)).toBe(20);
    expect(walkTime(true, from - 2)).toBe(-2);
    expect([walkTime(false, from + 20), walkTime(true, from - 60), walkTime(true, to)]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('keeps its distances, and nobody leaps', () => {
    const [one, other, before] = [createWalkSpot(), createWalkSpot(), createWalkSpot()];
    const steady = MARCHERS.filter(({ restless }) => !restless);
    // Until the drum is back, and they part.
    const back = (way.length - headAt(0)) / FAIR_CONFIG.parade.pace;
    for (let seconds = 0; seconds < back; seconds += 0.1)
      MARCHERS.forEach((marcher) => {
        placeOf(way, marcher, seconds, one);
        placeOf(way, marcher, seconds - 0.1, before);
        const step = Math.hypot(one.x - before.x, one.z - before.z);
        expect(step, `${String(marcher.seed)} at ${seconds.toFixed(1)}`).toBeLessThan(
          marcher.restless ? 0.62 : 0.3,
        );
        for (const neighbour of steady) {
          if (neighbour === marcher) continue;
          placeOf(way, neighbour, seconds, other);
          expect(
            Math.hypot(one.x - other.x, one.z - other.z),
            `${String(marcher.seed)} and ${String(neighbour.seed)} at ${seconds.toFixed(1)}`,
          ).toBeGreaterThan(0.5);
        }
      });
  });

  it('has somebody beside it who is near one of them', () => {
    const spot = way.at(headAt(30), createWalkSpot());
    expect(awayFromLine(way, 30, spot)).toBeLessThan(0.01);
    expect(isBeside(way, 30, { x: spot.x + 4, z: spot.z + 3 })).toBe(true);
    expect(isBeside(way, 30, { x: spot.x + FAIR_CONFIG.parade.beside + 1, z: spot.z })).toBe(false);
  });

  it('is made up of people who are nobody else', () => {
    const own = MARCHERS.map(({ seed }) => seed);
    const others = new Set([
      ...NEIGHBORHOOD_FOLK.flatMap(({ people }) => people.map(({ seed }) => seed)),
      ...Object.values(TET_FOLK).flat(),
      ...TROUPE.map(({ seed }) => seed),
    ]);
    expect(new Set(own).size).toBe(own.length);
    for (const seed of own) expect(others.has(seed), String(seed)).toBe(false);
  });
});
