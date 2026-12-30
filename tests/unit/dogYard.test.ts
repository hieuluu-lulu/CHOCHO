import { BoxGeometry, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { COURSE_IDS, courseOf, pointOn } from '../../shared/bikeCourses';
import { YARD_DOGS } from '../../src/data/dogs';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { DogBody } from '../../src/game/entities/Dog/DogBody';
import { DogNavigator } from '../../src/game/entities/Dog/DogNavigator';
import type { Spot } from '../../src/game/navigation/Spot';
import { WalkPaths } from '../../src/game/pastimes/group/WalkPaths';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { buildDogYard } from '../../src/game/world/countryside/buildDogYard';
import { createCountryDogs } from '../../src/game/world/countryside/countryDogs';
import {
  DOG_YARD,
  DOG_YARD_BRICKS,
  DOG_YARD_GATE,
  DOG_YARD_GROUNDS,
  DOG_YARD_HOLE,
  HEIST_PLACE,
} from '../../src/game/world/countryside/dogYardLayout';
import { COUNTRY_LANDSCAPE, COUNTRY_PADDIES } from '../../src/game/world/countryside/fields';
import { NEIGHBORHOOD_BOUNDS } from '../../src/game/world/neighborhood/layout';
import * as animals from '../../src/game/world/neighborhood/neighborhoodAnimals';
import * as finds from '../../src/game/world/neighborhood/neighborhoodFinds';
import * as folk from '../../src/game/world/neighborhood/neighborhoodFolk';
import * as play from '../../src/game/world/neighborhood/neighborhoodPlay';
import * as secrets from '../../src/game/world/neighborhood/neighborhoodSecrets';
import * as story from '../../src/game/world/neighborhood/neighborhoodStory';
import * as life from '../../src/game/world/neighborhood/villageLife';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { contains, overlaps } from '../../src/game/world/paddy/paddyPlots';
import { withoutUndersides } from '../../src/game/world/undersides';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';
import { createFakeMaterials } from './fakeAssets';
import { createNeighborhoodNav, HOP, roam } from './neighborhoodMap';

const DT = 1 / 60;
const { solids, world } = createNeighborhoodNav();
const place = HEIST_PLACE;
const { radius, height, stepHeight } = PLAYER_CONFIG;
/** The yard with some ground round it, up to and over the middle path. */
const ROUND = { minX: -26, maxX: 6, minZ: -82, maxZ: -58 };
const START = { x: place.meeting.x, y: 0, z: place.meeting.z };
const inYard = ({ x, z }: Spot): boolean => contains(DOG_YARD, x, z);

/** Every spot that data of the world name, however deep down, as `{ x, z }` or as a pair. */
function spotsIn(data: unknown, seen = new Set<unknown>()): Spot[] {
  if (typeof data !== 'object' || data === null || seen.has(data)) return [];
  seen.add(data);
  const own: Spot[] = [];
  if ('x' in data && 'z' in data && typeof data.x === 'number' && typeof data.z === 'number')
    own.push({ x: data.x, z: data.z });
  if (Array.isArray(data)) {
    const pair: readonly unknown[] = data;
    const [x, z] = pair;
    if (pair.length < 4 && typeof x === 'number' && typeof z === 'number') own.push({ x, z });
  }
  const inside = data instanceof Map ? [...data.values()] : Object.values(data);
  return [...own, ...inside.flatMap((value: unknown) => spotsIn(value, seen))];
}

/** Every spot that somebody stands on, or something lies on. */
const SPOTS: Readonly<Record<string, Spot>> = {
  ...{ lure: place.lure, basket: place.basket, meeting: place.meeting },
  ...{ outside: place.hole.outside, inside: place.hole.inside },
  ...Object.fromEntries(place.kids.map((spot, index) => [`kid ${String(index)}`, spot])),
  ...Object.fromEntries(place.victims.map((spot, index) => [`victim ${String(index)}`, spot])),
  ...Object.fromEntries(place.heap.map((spot, index) => [`pair ${String(index)}`, spot])),
  ...Object.fromEntries(YARD_DOGS.map((id) => [`${id} begging`, place.begging[id]])),
  ...Object.fromEntries(YARD_DOGS.map((id) => [`${id} at home`, place.dogs[id]])),
};

describe('the yard of ông Cửu', () => {
  const walking = roam(world, stepHeight, ROUND, START);
  const jumping = roam(world, HOP, ROUND, START);

  it('has room at every spot of the game, all of them level and to be walked to', () => {
    for (const [name, { x, z }] of Object.entries(SPOTS)) {
      const ground = world.terrainHeight(x, z);
      expect(ground, name).toBeGreaterThanOrEqual(0);
      expect(ground, name).toBeLessThan(0.14);
      expect(world.isCircleFree(x, z, radius, ground + 0.02, height), name).toBe(true);
      expect(walking.reaches(x, z), name).toBe(true);
    }
  });

  it('lies as deep in the yard or before it as its plan says', () => {
    for (const spot of [...place.heap, place.hole.inside, ...Object.values(place.begging)])
      expect(inYard(spot)).toBe(true);
    for (const spot of [place.lure, place.lookout, place.basket, place.hole.outside])
      expect(inYard(spot)).toBe(false);
  });

  it('has a pile of bricks that one walks up, and looks over the hedge from', () => {
    const { x, z, height: high } = place.lookout;
    expect(high).toBe(DOG_YARD_BRICKS.height);
    expect(world.groundHeight(x, z, 0.1, high + 0.1)).toBeCloseTo(high, 5);
    expect(
      walking.spots.some(
        (spot) => Math.hypot(spot.x - x, spot.z - z) < 0.5 && Math.abs(spot.y - high) < 0.01,
      ),
    ).toBe(true);
    // Over the hedge, from up there and not from the ground: to a dog in the middle of the yard.
    const { khoang } = place.dogs;
    const seesFrom = (eye: number): boolean =>
      world.hasLineOfSight({ x, y: eye, z }, { x: khoang.x, y: 0.5, z: khoang.z });
    expect(seesFrom(high + height * 0.9)).toBe(true);
    expect(seesFrom(1)).toBe(false);
  });

  it('is got into by the gate and by the hole, and by nothing else', () => {
    const half = { x: DOG_YARD_HOLE.width / 2, z: DOG_YARD_GATE.width / 2 };
    const block = (x: number, z: number, halfX: number, halfZ: number): Solid => ({
      ...{ kind: 'box', x, z, halfX, halfZ, yaw: 0, minY: 0, maxY: 4 },
    });
    const gate = block(DOG_YARD.maxX, DOG_YARD_GATE.z, 0.3, half.z);
    const hole = block(DOG_YARD_HOLE.x, DOG_YARD.minZ, half.x, 0.3);
    const inside = (shut: readonly Solid[]): boolean => {
      const other = new CollisionWorld(
        [...solids, ...shut],
        NEIGHBORHOOD_BOUNDS,
        COUNTRY_LANDSCAPE,
      );
      return roam(other, HOP, ROUND, START).spots.some(inYard);
    };
    expect(inside([gate])).toBe(true);
    expect(inside([hole])).toBe(true);
    // Not even by a jump off the bricks.
    expect(inside([gate, hole])).toBe(false);
  });

  it('is no trap, and nobody gets up on the hedge or on the roof', () => {
    expect(walking.traps).toEqual([]);
    expect(jumping.traps).toEqual([]);
    expect(Math.max(...jumping.spots.map(({ y }) => y))).toBeLessThan(HOP + 0.05);
  });

  it('gives cover between the hole and the heap from who lies farther off', () => {
    const { khoang, coc } = place.dogs;
    const sees = (dog: Spot, to: Spot): boolean =>
      world.hasLineOfSight({ x: dog.x, y: 0.5, z: dog.z }, { x: to.x, y: 0.8, z: to.z });
    expect(sees(khoang, place.hole.inside)).toBe(false);
    expect(sees(coc, place.hole.inside)).toBe(false);
    // The one that lies in the middle sees a corner of the heap, the other nothing of it.
    expect(place.heap.filter((pair) => sees(khoang, pair)).length).toBeLessThan(5);
    expect(place.heap.filter((pair) => sees(coc, pair))).toEqual([]);
  });
});

describe('the ways of those who live there', () => {
  const dogs = createCountryDogs(world).filter(({ profile }) =>
    YARD_DOGS.some((id) => id === profile.id),
  );
  const middle =
    COUNTRY_LANDSCAPE.stations[COUNTRY_LANDSCAPE.plan.ways.findIndex(({ id }) => id === 'middle')];
  const pathAt = (z: number): Spot =>
    (middle ?? []).reduce((best, at) => (Math.abs(at.z - z) < Math.abs(best.z - z) ? at : best));

  it.each(dogs.map((dog) => [dog.profile.id, dog] as const))(
    '%s runs to the fish, to the heap, out both ways and along the path, and home',
    (id, { profile, nav, x, z, facing }) => {
      if (!nav) throw new Error(`${id} cannot find its way`);
      const body = new DogBody(world, profile, x, z, facing);
      const { heap, hole, lure, basket } = place;
      const [first = place.basket, last = place.basket] = [heap[0], heap.at(-1)];
      const begging = place.begging[id as keyof typeof place.begging];
      const goals: readonly (readonly [string, Spot])[] = [
        ['the fish', begging],
        ['the heap', first],
        ['out of the hole', hole.outside],
        ['the basket', basket],
        ['back in by the gate', begging],
        ['the lure', lure],
        ['north along the path', pathAt(-84)],
        ['home', { x, z }],
        ['south along the path', pathAt(-47)],
        ['round the back', { x: -22.8, z: -70 }],
        ['the heap again', last],
        ['home again', { x, z }],
      ];
      for (const [name, goal] of goals) {
        const navigator = new DogNavigator(nav);
        let time = 0;
        for (; time < 25 && navigator.status !== 'arrived'; time += DT) {
          navigator.travelTo(goal.x, goal.z, 0.35);
          navigator.update(DT, body.position.x, body.position.z);
          if (navigator.status !== 'moving') continue;
          const standOff = navigator.isOnLastLeg ? 0 : null;
          const { targetX, targetZ } = navigator;
          body.moveTowards(DT, targetX, targetZ, profile.runSpeed, standOff);
          // Never through the hedge, whichever way it takes.
          const at = body.position;
          expect(world.isCircleFree(at.x, at.z, profile.radius - 0.05, 0.15, 0.5)).toBe(true);
        }
        expect(navigator.status, name).toBe('arrived');
        expect(Math.hypot(body.position.x - goal.x, body.position.z - goal.z)).toBeLessThan(0.6);
      }
    },
  );

  it('lead children in by the hole and by the gate, straight through the middle', () => {
    const paths = new WalkPaths(world, place.ground, place.meeting, 'heist');
    const walk = (from: Spot, to: Spot): readonly Spot[] => [from, ...paths.lead(from, to)];
    const crossings = (way: readonly Spot[]): string[] =>
      way.slice(1).flatMap((to, index) => {
        const from = way[index] ?? to;
        expect(world.isSegmentClear(from.x, from.z, to.x, to.z, 0.2, 0.4, 1.2)).toBe(true);
        if (inYard(from) === inYard(to)) return [];
        return Math.min(from.z, to.z) < DOG_YARD.minZ ? ['hole'] : ['gate'];
      });
    const [heap = place.basket] = place.heap;
    expect(crossings(walk(place.hole.outside, heap))).toEqual(['hole']);
    expect(crossings(walk(heap, place.hole.outside))).toEqual(['hole']);
    expect(crossings(walk(place.lure, place.begging.ven))).toEqual(['gate']);
    // Whichever is shorter from where they wait, and nothing in between. To the bricks they get as
    // far as the foot of the steps: from there it goes up.
    const foot = { x: place.lookout.x, z: place.lookout.z + 2.1 };
    for (const kid of place.kids)
      for (const goal of [place.lure, place.basket, place.hole.outside, foot, heap])
        expect(crossings(walk(kid, goal)).length).toBeLessThan(2);
  });
});

describe('what was there before', () => {
  const grounds = DOG_YARD_GROUNDS;

  it('has left it whole plots or neatly cut ones', () => {
    const plots = COUNTRY_PADDIES.flatMap((field) => field.plots);
    expect(plots.filter((plot) => overlaps(plot, grounds))).toEqual([]);
    const near = { minX: -26, maxX: 4, minZ: -86, maxZ: -52 };
    for (const plot of plots.filter((one) => overlaps(one, near))) {
      const [wide, deep] = [plot.maxX - plot.minX, plot.maxZ - plot.minZ];
      expect(Math.min(wide, deep), JSON.stringify(plot)).toBeGreaterThan(3.8);
    }
  });

  it('has nobody and nothing standing in it but what belongs there', () => {
    const own = new WorldBuilder();
    buildDogYard(own);
    const mine = new Set(own.solids.map(({ x, z }) => `${x.toFixed(2)}|${z.toFixed(2)}`));
    const strange = solids.filter(
      ({ x, z }) => contains(grounds, x, z) && !mine.has(`${x.toFixed(2)}|${z.toFixed(2)}`),
    );
    expect(strange).toEqual([]);

    const { heist, ...pastimes } = NEIGHBORHOOD_PASTIMES;
    expect(heist).toBe(place);
    const spots = spotsIn([folk, animals, finds, secrets, story, play, life, pastimes]);
    expect(spots.length).toBeGreaterThan(500);
    // All that names a spot there is what the game is found by.
    const { x, z } = place.meeting;
    expect(spots.filter((spot) => contains(grounds, spot.x, spot.z))).toEqual([{ x, z }]);
  });

  it('is on the way of no race', () => {
    const point = { x: 0, z: 0, yaw: 0 };
    for (const course of COURSE_IDS.map(courseOf))
      for (let gone = 0; gone < course.lap; gone += 1) {
        pointOn(course, gone, 0, point);
        // The middle path itself runs by, beyond the ground before the gate.
        expect(contains({ ...grounds, maxX: 1 }, point.x, point.z), course.id).toBe(false);
      }
  });
});

describe('what it costs', () => {
  it('is drawn with the mound next to it, and is light enough for that', () => {
    const own = new WorldBuilder();
    buildDogYard(own);
    let triangles = 0;
    own.build('dog-yard', createFakeMaterials(), { castShadow: false }).traverse((child) => {
      if (child instanceof Mesh)
        triangles += (child as Mesh).geometry.getAttribute('position').count / 3;
    });
    expect(triangles).toBeLessThan(20_000);
  });

  it('leaves out the underside of what stands on the ground, and nothing else', () => {
    const cornersOf = (y: number): number =>
      withoutUndersides(new BoxGeometry(1, 1, 1).translate(0, y, 0)).getAttribute('position').count;
    // Ten of its twelve triangles, each with corners of its own.
    expect(cornersOf(0.5)).toBe(30);
    // One that hangs in the air is given back as it was, with four corners to a side.
    expect(cornersOf(1.5)).toBe(24);
  });
});
