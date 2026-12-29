import { describe, expect, it } from 'vitest';
import { BOAT_TABLE, WAY_PASSAGE } from '../../shared/village';
import { LANDINGS, RIVER_CONFIG, type Landing } from '../../src/data/river';
import { Harbour } from '../../src/game/river/Harbour';
import { passagesBetween, type Pose } from '../../src/game/river/Passage';
import { laneOf } from '../../src/game/river/ferryLane';
import { RiverTraffic } from '../../src/game/river/RiverTraffic';
import {
  isRiver,
  RIVER_BERTHS,
  RIVER_PLACEMENT,
} from '../../src/game/world/countryside/riverBerths';
import { berthOf, DT, launchFerry, playRiver } from './riverPlay';

const VILLAGE: readonly Landing[] = ['village', 'ferry-village'];
const sideOf = (landing: Landing): string => (VILLAGE.includes(landing) ? 'village' : 'islet');
const turned = (angle: number): number => Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));

describe('a way off the round', () => {
  it('leads smoothly from one pose to the other', () => {
    const from: Pose = { x: 0, z: 0, yaw: 0.4 };
    for (const to of [
      { x: 30, z: -12, yaw: 2 },
      { x: -14, z: 9, yaw: -1.2 },
      { x: 0, z: 40, yaw: 0 },
    ]) {
      const ways = passagesBetween(from, to, { radius: 5 });
      expect(ways.length).toBeGreaterThan(1);
      for (const way of ways) {
        const [here, last] = [
          { x: 0, z: 0 },
          { x: 0, z: 0 },
        ];
        way.at(0, last);
        for (let along = 0.25; along <= way.length; along += 0.25) {
          way.at(along, here);
          expect(Math.hypot(here.x - last.x, here.z - last.z)).toBeLessThan(0.2501);
          expect(turned(way.headingAt(along) - way.headingAt(along - 0.25))).toBeLessThan(0.0501);
          [last.x, last.z] = [here.x, here.z];
        }
        way.at(way.length, here);
        expect(Math.hypot(here.x - to.x, here.z - to.z)).toBeLessThan(1e-6);
        expect(turned(way.headingAt(way.length) - to.yaw)).toBeLessThan(1e-6);
      }
    }
  });

  it('is there from almost anywhere to every landing, over to the other side and home', () => {
    const { boats } = new RiverTraffic(RIVER_PLACEMENT, 7);
    // Across the way of the ferry, too: they go straight over it.
    const lane = laneOf(launchFerry());
    const harbour = new Harbour(RIVER_PLACEMENT.chart, boats, lane);
    const spot = { x: 0, z: 0 };
    let [asked, found] = [0, 0];
    for (const boat of boats) {
      if (boat.plan.craft !== 'market') continue;
      for (let along = 1; along < boat.round.length; along += 12) {
        for (const landing of LANDINGS) {
          boat.turnInto(boat.round, along);
          boat.stay = 0;
          asked += 1;
          const voyage = harbour.voyageTo(boat, landing);
          if (!voyage) continue;
          found += 1;
          expect(voyage.stop.landing).toBe(landing);
          boat.turnInto(voyage.way, voyage.way.length);
          boat.stay = 5;
          const over = harbour.voyageTo(boat, harbour.opposite(boat, landing));
          expect(over, `over from ${landing}`).not.toBeNull();
          expect(sideOf(harbour.opposite(boat, landing))).not.toBe(sideOf(landing));
          const home = harbour.wayHome(boat);
          expect(home.leadsTo?.round).toBe(boat.round);
          for (const way of [voyage.way, over?.way, home])
            for (let meters = 0; way && meters < way.length; meters += 0.5) {
              way.at(meters, spot);
              expect(isRiver(spot.x, spot.z), `${landing} ${JSON.stringify(spot)}`).toBe(true);
            }
          for (const way of [voyage.way, over?.way])
            if (way) expect(lane.stretch(way)).toBeLessThanOrEqual(RIVER_CONFIG.call.beside);
        }
      }
    }
    expect(found / asked).toBeGreaterThan(0.97);
  }, 20000);
});

describe('calling for a boat', () => {
  it.each(LANDINGS)(
    'brings the nearest one to the landing %s, whatever its round is',
    (landing) => {
      let [longest, walks] = [0, 0];
      const rounds = new Set<string>();
      // At one time or another, wherever the boats are just then.
      for (const wait of [3, 21, 47, 80, 118, 160]) {
        const { traffic, lift, run, until, standAt, player, heard } = playRiver({
          withFerry: true,
        });
        run(wait);
        until('nobody lies there', () => !traffic.lyingAt(landing), 60);
        standAt(landing);
        const expected = traffic.arrivalAt(landing);
        lift.hailFrom(landing);
        expect([lift.called, lift.attended, heard]).toEqual([landing, true, ['hail']]);
        const took = until('one lies there', () => traffic.lyingAt(landing) !== null, 100);
        longest = Math.max(longest, took);
        // Not much later than was promised, unless it had to make way for somebody.
        if (expected < Infinity) expect(took).toBeLessThan(expected * 2 + 25);
        const boat = traffic.lyingAt(landing);
        if (!boat) throw new Error('No boat');
        rounds.add(boat.plan.route);
        expect(sideOf(boat.next ?? landing)).not.toBe(sideOf(landing));
        run(0.1);
        expect(lift.called).toBeNull();
        // If somebody else was at this end of the wharf it lies at the other.
        if (lift.distanceFrom(player.position) === Infinity) {
          walks += 1;
          expect(lift.line).toBe('there');
          const berths = RIVER_BERTHS.filter(({ id }) => id === landing);
          player.position.copy(berths.at(-1)?.ashore ?? player.position);
        }
        expect(lift.distanceFrom(player.position)).toBeLessThan(RIVER_CONFIG.lift.reach);
        expect(lift.action).toBe('lift');
      }
      expect(walks).toBeLessThan(3);
      expect(longest).toBeLessThan(65);
      expect(rounds.size).toBeGreaterThan(1);
    },
    20000,
  );

  it('sends nobody where a boat is about to put in by itself, and that one waits for them', () => {
    const { traffic, lift, until, standAt } = playRiver();
    const almost = (): boolean =>
      traffic.boats.some(
        (boat) => !boat.moored && !boat.yields && boat.next === 'village' && boat.toBerth < 0.8,
      );
    until('one is about to put in', () => !traffic.lyingAt('village') && almost(), 200);
    standAt('village');
    lift.hailFrom('village');
    until('it lies there', () => traffic.lyingAt('village') !== null, 8);
    expect(traffic.boats.filter(({ errand }) => errand?.fetches)).toHaveLength(0);
    expect(traffic.lyingAt('village')?.stay).toBeCloseTo(RIVER_CONFIG.call.stay, 0);
  });

  it('takes them over to the other side, and goes back to its round', () => {
    for (const landing of ['ferry-village', 'north'] as const) {
      const { traffic, lift, until, standAt, player } = playRiver({ withFerry: true });
      until('nobody lies there', () => !traffic.lyingAt(landing), 60);
      standAt(landing);
      lift.hailFrom(landing);
      until('one lies there', () => traffic.lyingAt(landing) !== null, 100);
      standAt(landing);
      const { target } = lift;
      lift.interact(player);
      const boat = traffic.boats[lift.index ?? -1];
      if (!boat) throw new Error('Not in a boat');
      until('it is over', () => !lift.active, 110);
      expect(traffic.landingOf(boat)).toBe(target);
      expect(sideOf(berthOf(target as Landing).id)).not.toBe(sideOf(landing));
      until('it is on its round again', () => !boat.strays && !boat.moored, 200);
      expect(boat.route).toBe(boat.round);
      expect(boat.errand).toBeNull();
    }
  }, 20000);

  it('tells how far off the boat still is, and asks nobody to call twice', () => {
    const { traffic, lift, player, until, standAt, run } = playRiver();
    until(
      'nobody lies there or comes',
      () => {
        standAt('village');
        return lift.line === 'wait';
      },
      200,
    );
    expect([lift.action, lift.count]).toEqual(['hail', null]);
    lift.interact(player);
    run(0.5, () => {
      standAt('village');
    });
    expect(lift.distanceFrom(player.position)).toBe(Infinity);
    const counts: number[] = [];
    until(
      'one lies there',
      () => traffic.lyingAt('village') !== null,
      90,
      () => {
        standAt('village');
        if (lift.count !== null) counts.push(lift.count);
      },
    );
    expect(counts.length).toBeGreaterThan(10);
    expect(counts[0] ?? 0).toBeGreaterThan(counts.at(-1) ?? 0);
    expect(counts.every((count) => count % 5 === 0)).toBe(true);
  });

  it('is over when whoever called has gone away: nobody lies there for ever', () => {
    const { traffic, lift, player, run, until, standAt } = playRiver();
    until('nobody lies there', () => !traffic.lyingAt('ferry-islet'), 10);
    standAt('ferry-islet');
    lift.hailFrom('ferry-islet');
    run(1);
    const boat = traffic.boats.find(({ errand }) => errand?.fetches === 'ferry-islet');
    if (!boat) throw new Error('Nobody comes');
    player.position.x -= 40;
    run(0.1);
    expect(lift.called).toBeNull();
    until('it is on its round again', () => !boat.strays && boat.errand === null, 200);
  });

  it('is got into from anywhere on a landing of the ferry, which has but one end', () => {
    const { traffic, lift, until, standAt, player } = playRiver();
    standAt('ferry-village');
    lift.hailFrom('ferry-village');
    until('it lies there', () => traffic.lyingAt('ferry-village') !== null, 100);
    const { ashore } = berthOf('ferry-village');
    for (const back of [0, 1, 2]) {
      player.position.set(ashore.x + back, ashore.y, ashore.z);
      expect(lift.distanceFrom(player.position)).toBeLessThan(RIVER_CONFIG.lift.wharf);
      expect(lift.action).toBe('lift');
    }
  });

  it('takes the bicycle along, and whoever came riding rides on', () => {
    for (const rides of [true, false]) {
      const { traffic, lift, player, cargo, until, standAt } = playRiver();
      until('nobody lies there', () => !traffic.lyingAt('village'), 60);
      standAt('village');
      cargo.riding = rides;
      cargo.bicycle.position.copy(player.position).x += rides ? 0 : 5;
      lift.hailFrom('village');
      until('one lies there', () => traffic.lyingAt('village') !== null, 100);
      standAt('village');
      lift.interact(player);
      expect(cargo.heard).toEqual(['load']);
      until(
        'it is over',
        () => !lift.active,
        110,
        () => {
          if (cargo.bicycle.position.y < 1) return;
          expect(cargo.bicycle.position.distanceTo(player.position)).toBeLessThan(2.4);
        },
      );
      expect(cargo.heard).toEqual(['load', rides ? 'lend' : 'unload']);
      expect(cargo.bicycle.position.distanceTo(player.position)).toBeLessThan(4);
    }
  });
});

/** Whoever comes round farther than this, in radians, has been rowed in a circle. */
const CIRCLE = 4.5;

describe('whoever is rowed over', () => {
  // One part of the day after the other, for each landing: the boats are somewhere else each time.
  it.each([4, 58, 131, 207])(
    'is never taken round in a circle, and soon there, from %i seconds on',
    (wait) => {
      for (const from of LANDINGS) {
        const { traffic, lift, run, until, standAt, player } = playRiver({ withFerry: true });
        run(wait);
        standAt(from);
        // At whichever end of the wharf a boat lies that has not all but left again.
        const ends = RIVER_BERTHS.filter(({ id }) => id === from);
        until(
          'one can get in',
          () => {
            if (!traffic.lyingAt(from) && !lift.called) lift.hailFrom(from);
            return ends.some(({ ashore }) => {
              player.position.copy(ashore);
              return traffic.lyingAt(from) && lift.distanceFrom(ashore) < RIVER_CONFIG.lift.reach;
            });
          },
          100,
        );
        lift.interact(player);
        const boat = traffic.boats[lift.index ?? -1];
        if (!boat) throw new Error('Not in a boat');
        let [heading, round, seconds] = [0, 0, 0];
        for (; lift.active && seconds < 120; seconds += DT) {
          const { yaw } = boat;
          run(DT);
          heading += Math.atan2(Math.sin(boat.yaw - yaw), Math.cos(boat.yaw - yaw));
          round = Math.max(round, Math.abs(heading));
        }
        expect(round, `from ${from}`).toBeLessThan(CIRCLE);
        expect(seconds, `from ${from}`).toBeLessThan(80);
      }
    },
    30000,
  );
});

describe('a boat that has been called, in another window', () => {
  it('is where it is told, and goes on when whoever kept it has left', () => {
    const here = playRiver();
    const there = new RiverTraffic(RIVER_PLACEMENT, 99);
    here.until('nobody lies there', () => !here.traffic.lyingAt('ferry-village'), 60);
    here.standAt('ferry-village');
    here.lift.hailFrom('ferry-village');
    const rows = here.traffic.boats.map(() => BOAT_TABLE.create());
    here.run(6, () => {
      here.traffic.boats.forEach((boat, index) => {
        const row = rows[index];
        if (row) boat.describeTo(row);
      });
      there.update(
        DT,
        rows.map((row) => BOAT_TABLE.read(BOAT_TABLE.write(row)) ?? row),
      );
    });
    const index = here.traffic.boats.findIndex(({ errand }) => errand?.fetches);
    const boat = there.boats[index];
    if (!boat) throw new Error('Nobody comes');
    expect(rows[index]?.way).toBe(WAY_PASSAGE);
    expect(boat.next).toBe('ferry-village');
    // It knows neither its way nor for whom it goes, only where: it finds that out by itself.
    let took = 0;
    let last = { x: boat.x, z: boat.z };
    for (; took < 60 && there.lyingAt('ferry-village') === null; took += DT) {
      there.call('ferry-village', berthOf('ferry-village').ashore);
      there.update(DT);
      expect(Math.hypot(boat.x - last.x, boat.z - last.z)).toBeLessThan(0.12);
      last = { x: boat.x, z: boat.z };
    }
    expect(there.lyingAt('ferry-village')).toBe(boat);
  });
});
