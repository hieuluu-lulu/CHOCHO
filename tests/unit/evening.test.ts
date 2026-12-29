import { describe, expect, it } from 'vitest';
import { DAY_BEGINS } from '../../src/data/day';
import { INDOORS, PLANNING } from '../../src/data/evening';
import { FolkSystem } from '../../src/game/systems/FolkSystem';
import { Hush } from '../../src/game/systems/Hush';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { createFakeAssets } from './fakeAssets';

const DT = 1 / 20;
/** On the islet close to the houses on stilts, in the market, and at the gate of the hamlet. */
const WATCHED = [
  ['the islet', -190, -28],
  ['the market', 62, -2],
  ['the gate', 0, 2],
] as const;
/** So far away the player still makes somebody out. */
const NEAR = 60;
/** And so far away somebody who has left the village is lost sight of. */
const PARTING = 39;
/** Where a road leaves the village; from where, and from right beside it, somebody watches it. */
const ROAD_END = { x: 121, z: 32 } as const;
const STARING = [
  ['the market', 62, -3],
  ['right beside it', 113, 29],
] as const;

describe('the evening on the whole map', () => {
  it.each(WATCHED)(
    'sees everybody home on their own feet before it is night, as seen from %s',
    (_, x, z) => {
      const { world, folk: groups, homeward } = createNeighborhood(createFakeAssets());
      if (!homeward) throw new Error('Nobody has a home');
      const hush = new Hush();
      const folk = new FolkSystem(world, groups, () => undefined, hush, homeward.roads);
      const people = folk.groups.flatMap((each) =>
        each.group.household === true ? [] : each.people,
      );
      const visitor = { x, z, facing: 0, speed: 0, riding: false };
      const homes = people.map(() => ({ to: '', left: Infinity, beds: Infinity, past: false }));
      const trips = people.map((): unknown => null);
      const seen = people.map(() => false);
      const lost: string[] = [];
      for (let time = PLANNING - 5; time < DAY_BEGINS.night; time += DT) {
        // The player looks round all the time: whoever they turn their back on is still there.
        hush.look(x, z, Math.sin(time), Math.cos(time));
        folk.update(DT, visitor, { time, wakeful: false });
        people.forEach((person, index) => {
          const home = homes[index];
          if (!home) return;
          // Whoever is past the last house may be lost sight of, but not from close by.
          const parted = home.past && Math.hypot(person.x - x, person.z - z) > PARTING;
          if (person.home && seen[index] && home.to !== '' && home.left > 0.5 && !parted)
            lost.push(`${home.to} at ${time.toFixed(0)}, ${home.left.toFixed(0)} m to go`);
          if (person.trip) {
            home.past ||= trips[index] !== null && trips[index] !== person.trip;
            trips[index] = person.trip;
            home.to = person.trip.door?.id ?? 'beyond';
            home.left = person.left;
            home.beds = person.trip.door?.beds ?? Infinity;
          }
          seen[index] = !person.home && Math.hypot(person.x - x, person.z - z) < NEAR;
        });
        // Whoever lives beyond the village is past the last house while it is still light.
        if (time > INDOORS.beyond + 4 && time < INDOORS.beyond + 4 + DT)
          people.forEach(({ trip, home }, index) => {
            if (!home && trip && !trip.door) expect(homes[index]?.past).toBe(true);
          });
      }
      expect(lost).toEqual([]);
      expect(people.filter(({ home }) => !home)).toHaveLength(0);
      const count = new Map<string, number>();
      for (const { to } of homes) count.set(to, (count.get(to) ?? 0) + 1);
      for (const { to, beds } of homes) expect(count.get(to) ?? 0, to).toBeLessThanOrEqual(beds);
      // Nobody walks off an island.
      people.forEach(({ placement }, index) => {
        if (placement.x < -170 && homes[index]?.to) expect(homes[index].to).not.toBe('beyond');
      });
    },
    60000,
  );

  it.each(STARING)(
    'has nobody stand about where the road leaves the village, watched from %s',
    (_, x, z) => {
      const { world, folk: groups, homeward } = createNeighborhood(createFakeAssets());
      if (!homeward) throw new Error('Nobody has a home');
      const hush = new Hush();
      const folk = new FolkSystem(world, groups, () => undefined, hush, homeward.roads);
      const people = folk.groups.flatMap((each) =>
        each.group.household === true ? [] : each.people,
      );
      const visitor = { x, z, facing: 0, speed: 0, riding: false };
      const waits = people.map(() => 0);
      const away = people.map(() => true);
      let [passed, vanished] = [0, 0];
      // The player never takes their eyes off it.
      hush.look(x, z, ROAD_END.x - x, ROAD_END.z - z);
      for (let time = 600; time < DAY_BEGINS.night + 45; time += DT) {
        folk.update(DT, visitor, { time, wakeful: false });
        people.forEach((person, index) => {
          const { home, trip, left } = person;
          if (home && !away[index] && !trip?.door && hush.sees(person.x, person.z)) vanished += 1;
          if (!home && trip && !trip.door) {
            waits[index] = left <= 0 ? (waits[index] ?? 0) + DT : 0;
            if (left <= 0) passed += 1;
          }
          expect(waits[index]).toBeLessThan(0.5);
          away[index] = home;
        });
      }
      // It is the right road, and they are all gone in the end.
      expect(passed).toBeGreaterThan(5);
      expect(vanished).toBe(0);
      expect(people.filter(({ home, trip }) => !home && trip)).toHaveLength(0);
    },
    60000,
  );
});
