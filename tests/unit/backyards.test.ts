import { Group, Mesh, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { DOG_AI_CONFIG } from '../../src/data/dogs';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import type { Spot } from '../../src/game/navigation/Spot';
import type { BackyardPlace } from '../../src/game/pastimes/HomePlaces';
import type { Bounds } from '../../src/game/physics/CollisionWorld';
import { Backyard } from '../../src/game/world/Backyard';
import { FRIENDS_GROUNDS, FRIENDS_YARDS } from '../../src/game/world/countryside/friendsLaneLayout';
import type { Homestead } from '../../src/game/world/Homestead';
import { COOP } from '../../src/game/world/kit/backyard/chickenCoop';
import { STY } from '../../src/game/world/kit/backyard/pigsty';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { HOME_COMPOUND } from '../../src/game/world/neighborhood/compoundPlan';
import { onMap } from '../../src/game/world/neighborhood/compounds';
import { FRIEND_COMPOUNDS } from '../../src/game/world/neighborhood/friendsLane';
import { HOME } from '../../src/game/world/neighborhood/homePlan';
import { HOME_YARD } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_DOGS } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { cornersOf } from './cornersOf';
import { createFakeAssets } from './fakeAssets';
import { HOP, roam } from './neighborhoodMap';

const { radius, height, stepHeight } = PLAYER_CONFIG;
const COMPOUNDS = [HOME_COMPOUND, ...FRIEND_COMPOUNDS];

const grown = ({ minX, maxX, minZ, maxZ }: Bounds, by: number): Bounds => ({
  ...{ minX: minX - by, maxX: maxX + by, minZ: minZ - by, maxZ: maxZ + by },
});
const isIn = ({ minX, maxX, minZ, maxZ }: Bounds, { x, z }: Spot): boolean =>
  x >= minX && x <= maxX && z >= minZ && z <= maxZ;
const holds = (outer: Bounds, inner: Bounds): boolean =>
  isIn(outer, { x: inner.minX, z: inner.minZ }) && isIn(outer, { x: inner.maxX, z: inner.maxZ });

/** Wherever somebody stands or walks to in there, by name. */
const spotsOf = (yard: BackyardPlace): Readonly<Record<string, Spot>> => ({
  door: yard.door,
  gate: yard.gate,
  'before the sty': yard.sty.stand,
  'the gap of the sty': yard.sty.gap,
  'the mud': yard.mud,
  'before the coop': yard.coop.stand,
  'the grain': yard.pan,
  'where it is strewn': yard.strew,
  'by the pond': yard.pond.stand,
  'before the hut': yard.hut.stand,
  'the jar': yard.bran,
  'the pole': yard.pole,
});

describe('the yards behind the houses', () => {
  const area = createNeighborhood(createFakeAssets());
  const { world, homesteads } = area;
  const friends = homesteads.slice(1);
  const house = (index: number): Homestead => {
    const found = homesteads[index];
    if (!found) throw new Error(`No house ${String(index)}`);
    return found;
  };
  /** The same spot of the plan behind the house with this number. */
  const at = (index: number, x: number, z: number): Spot => {
    const compound = COMPOUNDS[index];
    if (!compound) throw new Error(`No house ${String(index)}`);
    const { minX, minZ } = onMap(compound, x, z, x, z);
    return { x: minX, z: minZ };
  };
  /** On foot within the fences, the kitchen and a step beyond the gate; and on from `begin`. */
  const walk = (index: number, begin: Spot): ReturnType<typeof roam> => {
    const [from, to] = [at(index, -4.3, 12.4), at(index, 4.3, 28)];
    const within = {
      ...{ minX: Math.min(from.x, to.x), maxX: Math.max(from.x, to.x) },
      ...{ minZ: Math.min(from.z, to.z), maxZ: Math.max(from.z, to.z) },
    };
    const y = world.groundHeight(begin.x, begin.z, radius, 0.5);
    return roam(world, stepHeight, within, { ...begin, y });
  };
  /** In the kitchen, a step from the door. */
  const kitchen = (index: number): Spot => at(index, HOME.back.door.x, 14.2);
  const beyond = (index: number): Spot => at(index, HOME.back.gate.x, HOME.back.fence + 1.2);

  beforeAll(() => {
    expect(homesteads).toHaveLength(COMPOUNDS.length);
  });

  it('have the ground that the blocks around them leave to them, and nobody else’s', () => {
    const [own, ...others] = homesteads.map(({ places }) => places.backyard.bounds);
    if (!own) throw new Error('No home');
    expect(holds(HOME_YARD, own)).toBe(true);
    const lane = { ...FRIENDS_YARDS, minX: FRIENDS_GROUNDS.minX };
    others.forEach((bounds, index) => {
      expect(holds(lane, bounds), String(index)).toBe(true);
      const next = others[index + 1];
      if (next) expect(bounds.minZ).toBeGreaterThan(next.maxZ + 0.5);
    });
    for (const { places } of homesteads) {
      const { bounds } = places.backyard;
      const sides = [bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ].sort((a, b) => a - b);
      expect(sides[0]).toBeCloseTo(7.4);
      expect(sides[1]).toBeCloseTo(10);
      for (const dog of NEIGHBORHOOD_DOGS) expect(isIn(bounds, dog)).toBe(false);
      for (const { people } of NEIGHBORHOOD_FOLK)
        for (const person of people) expect(isIn(bounds, person)).toBe(false);
      // Whoever is out there is not in the house any more.
      for (const room of [places.room, ...places.rooms]) {
        const spots = Object.values(spotsOf(places.backyard));
        expect(spots.filter((spot) => isIn(room, spot))).toEqual([]);
      }
    }
  });

  it('are level and dry, with nothing growing in them that belongs to a field', () => {
    for (const { places } of homesteads) {
      const { minX, maxX, minZ, maxZ } = places.backyard.bounds;
      for (let x = minX; x <= maxX; x += 0.6)
        for (let z = minZ; z <= maxZ; z += 0.6) {
          expect(Math.abs(world.terrainHeight(x, z)), `${String(x)},${String(z)}`).toBeLessThan(
            0.1,
          );
          expect(area.life.cropAt(x, z)).toBeNull();
        }
    }
  });

  it.each(COMPOUNDS.map((_, index) => index))(
    'can be walked all over from the back door and from the gate, behind house %i',
    (index) => {
      const yard = house(index).places.backyard;
      const tours = [walk(index, yard.door), walk(index, beyond(index))];
      for (const [name, spot] of Object.entries(spotsOf(yard))) {
        expect(world.isCircleFree(spot.x, spot.z, radius, 0.1, height), name).toBe(true);
        for (const tour of tours) expect(tour.reaches(spot.x, spot.z), name).toBe(true);
      }
      for (const tour of tours) expect(tour.traps).toEqual([]);
    },
  );

  it('push nobody aside where the game has them stand', () => {
    for (const { id, places } of homesteads) {
      for (const [name, spot] of Object.entries(spotsOf(places.backyard))) {
        const feet = world.groundHeight(spot.x, spot.z, radius, stepHeight);
        const body = new Vector3(spot.x, feet, spot.z);
        // Whatever is higher than their feet, as if they could not even step onto it.
        const free = world.resolveCircle(body, new Vector3(), radius, feet + 0.02, feet + height);
        expect(free, `${id}, ${name}`).toBe(true);
        const aside = Math.hypot(body.x - spot.x, body.z - spot.z);
        expect(aside, `${id}, ${name}`).toBeLessThan(0.07);
      }
    }
  });

  it('are where one gets from the kitchen, wherever somebody lives', () => {
    const inside = (index: number): boolean => {
      const { floor, backyard } = house(index).places;
      const { x, z } = kitchen(index);
      return walk(index, backyard.door).reaches(x, z, floor);
    };
    expect(inside(0)).toBe(true);
    for (const friend of friends) friend.settle('friend');
    friends.forEach(({ id, places }, index) => {
      expect(inside(index + 1), id).toBe(true);
      const out = walk(index + 1, kitchen(index + 1));
      expect(out.reaches(places.backyard.gate.x, places.backyard.gate.z), id).toBe(true);
    });
    for (const friend of friends) friend.settle('nobody');
    friends.forEach(({ id }, index) => {
      expect(inside(index + 1), id).toBe(false);
    });
  });

  it('are nothing for dogs: they get in neither by the gate nor along the house', () => {
    const size = Math.min(...NEIGHBORHOOD_DOGS.map(({ profile }) => profile.radius));
    const tall = Math.max(...NEIGHBORHOOD_DOGS.map(({ profile }) => profile.height));
    const step = 0.2;
    homesteads.forEach(({ id, places }) => {
      const { bounds, door } = places.backyard;
      const around = grown(bounds, 2.4);
      const queue: (readonly [number, number])[] = [[0, 0]];
      const seen = new Set(['0|0']);
      const outside: string[] = [];
      // The queue grows as it is read: the loop ends when nothing new turns up.
      for (const [i, j] of queue) {
        const here = { x: door.x + i * step, z: door.z + j * step };
        if (!isIn(grown(bounds, 0.35), here)) outside.push(`${String(here.x)},${String(here.z)}`);
        for (const [di, dj] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const next = [i + di, j + dj] as const;
          const [x, z] = [door.x + next[0] * step, door.z + next[1] * step];
          if (seen.has(next.join('|')) || !isIn(around, { x, z })) continue;
          const free = world.isSegmentClear(
            ...([here.x, here.z, x, z, size] as const),
            ...([DOG_AI_CONFIG.stepHeight, tall] as const),
          );
          if (!free) continue;
          seen.add(next.join('|'));
          queue.push(next);
        }
      }
      expect(seen.size, id).toBeGreaterThan(500);
      expect(outside, id).toEqual([]);
    });
  });

  it('tell the animals of everything that stands in their way', () => {
    const { back } = HOME;
    const [ladder, coop] = [COOP.ladder, back.solid[1]];
    homesteads.forEach(({ id, places }, index) => {
      const yard = places.backyard;
      for (const { minX, maxX, minZ, maxZ } of yard.solid) {
        const middle = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
        // One gets into the sty by its gap; its walls are in the way all the same.
        const size = Math.max(maxX - minX, maxZ - minZ) / 2;
        expect(world.isCircleFree(middle.x, middle.z, size, 0.1, 0.9), id).toBe(false);
      }
      // What is not in that list stands at the fence, or is the pond, or the ladder of the hens.
      const known: Bounds[] = yard.solid.map((solid) => grown(solid, 0.12));
      const { pond, banana, trellis } = back;
      const corner = (minX: number, minZ: number, maxX: number, maxZ: number): void => {
        const compound = COMPOUNDS[index];
        if (compound) known.push(grown(onMap(compound, minX, minZ, maxX, maxZ), 0.12));
      };
      corner(pond.x - pond.halfX - 0.3, pond.z - pond.halfZ - 0.3, 3.7, pond.z + pond.halfZ + 0.3);
      corner(banana.x - 0.2, banana.z - 0.2, 3.7, 25.4);
      corner(-3.7, trellis.from, trellis.x + 0.2, trellis.to);
      corner(coop.minX, coop.minZ + COOP.width / 2 + ladder.foot, coop.maxX, coop.minZ);
      const odd: string[] = [];
      const { minX, maxX, minZ, maxZ } = yard.bounds;
      for (let x = minX + 0.15; x < maxX - 0.1; x += 0.15)
        for (let z = minZ + 0.15; z < maxZ - 0.1; z += 0.15)
          if (
            !world.isCircleFree(x, z, 0.08, 0.12, 0.8) &&
            !known.some((one) => isIn(one, { x, z }))
          )
            odd.push(`${x.toFixed(2)},${z.toFixed(2)}`);
      expect(odd, id).toEqual([]);
    });
  });

  it('have a sty into which a child can pour, and out of which nobody jumps over the front', () => {
    expect(STY.low).toBeLessThanOrEqual(0.49);
    expect(STY.trough.height).toBeLessThan(STY.low);
    for (const { places } of homesteads) {
      const { stand, trough } = places.backyard.sty;
      // Neither the camera nor a look is stopped by that wall, however low it is.
      const low = STY.low - 0.05;
      expect(world.hasLineOfSight({ ...stand, y: low }, { ...trough, y: low })).toBe(true);
      const over = [stand.x, stand.z, trough.x, trough.z, radius] as const;
      for (const y of [0.02, HOP]) expect(world.isSegmentClear(...over, y, y + 0.5)).toBe(false);
    }
  });

  it('are put up once, and stand there eight times', () => {
    const geometries = homesteads.map((home) => {
      const yard = area.object.getObjectByName(`backyard-${home.id}`);
      if (!yard) throw new Error(`No yard behind ${home.id}`);
      const found: unknown[] = [];
      let triangles = 0;
      yard.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const { geometry } = child as Mesh;
        found.push(geometry);
        triangles += cornersOf(geometry).length / 3;
      });
      // With what throws its shadow.
      expect(triangles).toBeLessThan(20_000);
      return found;
    });
    for (const list of geometries) expect(new Set(list)).toEqual(new Set(geometries[0]));
  });
});

describe('the gate of such a yard', () => {
  it('opens for whoever walks up to it, and falls shut behind them', () => {
    const parts = { yard: new Group(), leaf: new Group() };
    parts.yard.position.set(10, 0, 5);
    const backyard = new Backyard('a yard', {
      ...parts,
      ...{ hinge: { x: -0.5, z: 25.7 }, gap: { x: 0, z: 25.7 } },
    });
    const opened = (x: number, z: number): number => {
      backyard.pose(x, z, 200);
      return backyard.opened;
    };
    expect(opened(10, 25)).toBe(0);
    const near = opened(10, 29.3);
    expect(near).toBeGreaterThan(0);
    expect(near).toBeLessThan(1);
    expect(opened(10, 30.7)).toBe(1);
    expect(opened(10, 31.4)).toBe(1);
    expect(opened(10, 34)).toBe(0);
    // Far away nobody makes anything of it out.
    opened(10, 200);
    expect(backyard.object.visible).toBe(false);
  });
});
