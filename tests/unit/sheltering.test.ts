import { describe, expect, it } from 'vitest';
import { SHELTER_CONFIG, STORM_CONFIG } from '../../src/data/storm';
import type { Visitor } from '../../src/game/entities/Fauna/AnimalBody';
import type { Folk } from '../../src/game/entities/Folk/Folk';
import { DoorWatch } from '../../src/game/systems/DoorWatch';
import { FolkSystem } from '../../src/game/systems/FolkSystem';
import { Hush } from '../../src/game/systems/Hush';
import { BATHES } from '../../src/game/systems/Sheltering';
import { createHomeRoads, createShelters } from '../../src/game/world/neighborhood/homeRoads';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { isCovered } from '../../src/game/navigation/Shelters';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { addBodhiTree } from '../../src/game/world/kit/bodhiTree';
import { addShadeTree } from '../../src/game/world/kit/plants';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';
import { createNeighborhoodNav } from './neighborhoodMap';

const DT = 1 / 30;
const AWAY: Visitor = { x: 60, z: 0, facing: 0, speed: 0, riding: false };

/** The whole crowd of the village, with somebody who might see all of it. */
function village() {
  const { world, nav } = createNeighborhoodNav();
  const roads = createHomeRoads(world, nav.graph);
  const shelters = createShelters(world, roads);
  const hush = new Hush();
  const folk = new FolkSystem(
    world,
    NEIGHBORHOOD_FOLK,
    undefined,
    hush,
    roads,
    new DoorWatch(),
    shelters,
  );
  const info: Record<string, number | string | boolean> = {};
  const count = (what: 'exposed' | 'sheltering'): number => {
    folk.describe(info);
    return Number(info[`folk.${what}`]);
  };
  const run = (seconds: number, each: () => void = () => undefined): void => {
    for (let time = 0; time < seconds; time += DT) {
      folk.update(DT, AWAY);
      each();
    }
  };
  const crowd = folk.groups.flatMap(({ people }) => people);
  return { world, shelters, hush, folk, crowd, count, run };
}

describe('the crowd in a thunderstorm', () => {
  const { shelters, hush, crowd, count, run } = village();
  const spotOf = ({ x, z, yaw }: Folk) => ({ x, z, yaw });
  const { rain, people } = STORM_CONFIG;
  /** So long after they have begun to run the first drops fall. */
  const falls = rain.from - people.runs;
  /** What those did for a living who were rained on without an umbrella. */
  const bare: string[] = [];
  const inTheRain = (): Folk[] => {
    const wet = crowd.filter(
      (person) =>
        !person.home && person.shelter === 'runs' && !shelters.isCovered(person.x, person.z),
    );
    for (const { placement, caught, left } of wet)
      if (!caught && left > SHELTER_CONFIG.umbrella && !BATHES.includes(placement.task))
        bare.push(placement.task);
    return wet;
  };

  it('knows its roofs long before it rains, and that there is room for everybody', () => {
    run(60);
    expect(shelters.ready).toBe(true);
    expect(shelters.room).toBeGreaterThan(count('exposed'));
  });

  it('runs for a roof, and nobody leaps there', () => {
    const working = crowd.filter(({ home }) => !home);
    const before = new Map(working.map((person) => [person, spotOf(person)]));
    const outside = count('exposed');
    expect(outside).toBeGreaterThan(200);
    hush.storm = true;
    let farthest = 0;
    let runs = 0;
    const last = new Map(before);
    // From the tea hill it is a long run.
    let time = 0;
    const caught: number[] = [];
    run(100, () => {
      time += DT;
      hush.wet = time > falls;
      if (time > falls + 1 && caught.length < 60 / DT) caught.push(inTheRain().length);
      let running = 0;
      for (const person of working) {
        const was = last.get(person);
        if (person.shelter === 'runs') running += 1;
        if (was && !person.home)
          farthest = Math.max(farthest, Math.hypot(person.x - was.x, person.z - was.z));
        last.set(person, spotOf(person));
      }
      runs = Math.max(runs, running);
    });
    expect(runs).toBeGreaterThan(100);
    // Whom the rain catches has an umbrella, but for those who come out of the water; and before
    // long nobody is left out there but whoever comes from the farthest fields.
    expect(caught[0]).toBeGreaterThan(0);
    expect(bare).toEqual([]);
    expect(caught[Math.round(7 / DT)]).toBeLessThan(80);
    expect(caught[Math.round(20 / DT)]).toBeLessThan(35);
    expect(caught[Math.round(45 / DT)]).toBeLessThan(12);
    // No more than a long step at once, also where many squeeze past each other.
    expect(farthest).toBeLessThan(0.32);
    // One who picks tea is hemmed in by the bushes, and holds their hands over their head.
    const stay = crowd.filter(({ shelter }) => shelter === 'stays');
    expect(stay.length).toBeLessThanOrEqual(1);
    expect(count('exposed')).toBe(stay.length);
    for (const person of working) {
      if (person.shelter !== 'under' || person.home) continue;
      const { x, z } = person;
      expect(shelters.isCovered(x, z), person.placement.task).toBe(true);
    }
    expect(working.filter(({ shelter, caught: up }) => shelter === 'under' && up)).toEqual([]);
    // And no two of them stand on the same spot.
    const under = working.filter(({ shelter, home }) => shelter === 'under' && !home);
    expect(under.length).toBeGreaterThan(60);
    under.forEach((one, index) => {
      for (const other of under.slice(index + 1))
        expect(Math.hypot(one.x - other.x, one.z - other.z)).toBeGreaterThan(0.5);
    });
  });

  it('is back at work once it is over, each where they were', () => {
    hush.storm = hush.wet = false;
    // From the farthest fields it is a long walk, and here somebody would see them leap.
    run(250);
    expect(count('sheltering')).toBe(0);
    expect(count('exposed')).toBeGreaterThan(200);
    for (const person of crowd) {
      expect(person.shelter).toBeNull();
      if (person.home || person.walking) continue;
      const { x, z } = person.placement;
      expect(Math.hypot(person.x - x, person.z - z), person.placement.task).toBeLessThan(1.6);
    }
  });
});

describe('a tree in the rain', () => {
  const bounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
  it.each([
    ['the shade tree', addShadeTree],
    ['the bodhi tree', addBodhiTree],
  ])('%s keeps nobody dry, however broad it is', (_, add) => {
    const builder = new WorldBuilder();
    add(builder, {});
    const world = new CollisionWorld(builder.solids, bounds);
    // There is a crown overhead, but the rain comes through.
    expect(world.isCircleFree(2.6, 0, 0.05, 1.8, 7)).toBe(false);
    expect(isCovered(world, 2.6, 0)).toBe(false);
    expect(world.skyHeight(2.6, 0)).toBeLessThan(1);
  });
});
