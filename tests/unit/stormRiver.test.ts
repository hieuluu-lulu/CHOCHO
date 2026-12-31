import { describe, expect, it } from 'vitest';
import { FERRY_CONFIG } from '../../src/data/pastimes';
import { STORM_CONFIG } from '../../src/data/storm';
import { DoorWatch } from '../../src/game/systems/DoorWatch';
import { Hush } from '../../src/game/systems/Hush';
import { Storm } from '../../src/game/systems/Storm';
import { createHomeRoads, createShelters } from '../../src/game/world/neighborhood/homeRoads';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { createNeighborhoodNav } from './neighborhoodMap';
import { berthOf, DT, launchFerry, playRiver, Traveller } from './riverPlay';

const { rain, people } = STORM_CONFIG;
const placed = NEIGHBORHOOD_PASTIMES.ferry;
if (!placed) throw new Error('There is no ferry');
const { village, islet } = placed;

/** The river with the weather of one storm over it. */
function stormyRiver(lead: number) {
  const river = playRiver({ withFerry: true });
  const { traffic, ferry } = river;
  const storm = new Storm({ onFlash: () => undefined, onThunder: () => undefined });
  const hush = new Hush();
  river.run(lead);
  storm.begin(7);
  const weather = (): void => {
    storm.step(DT);
    [hush.squall, hush.wet] = [storm.brews, storm.rain > 0];
    if (ferry) ferry.stormy = hush.squall;
    [traffic.night.stormy, traffic.pours] = [hush.squall, hush.wet];
  };
  return { ...river, storm, weather };
}

describe('the boats of the river in a storm', () => {
  it.each([40, 73, 131, 200])('do not run in the rain, %s seconds after sunrise', (lead) => {
    const { traffic, ferry, storm, step, weather } = stormyRiver(lead);
    // Whoever stands at the landing sees all of it.
    const { x, z } = berthOf('ferry-village').ashore;
    const isSeen = (a: number, b: number): boolean => Math.hypot(a - x, b - z) < 78;
    traffic.night.isSeen = isSeen;
    let most = 0;
    while (storm.time < rain.until) {
      weather();
      step();
      for (const boat of traffic.boats) {
        if (!isSeen(boat.x, boat.z) || !isSeen(boat.previousX, boat.previousZ)) continue;
        most = Math.max(most, Math.hypot(boat.x - boat.previousX, boat.z - boat.previousZ));
      }
      // Whoever is on their way as the clouds come up is over the river before long.
      if (storm.time < rain.from + rain.pours + 4) continue;
      expect(ferry?.crossing).toBe(false);
      const rowing = traffic.boats.filter(({ moored, away, pace }) => !moored && !away && pace > 0);
      expect(rowing.length, `after ${String(storm.time)} s`).toBeLessThanOrEqual(1);
      if (storm.time > 30) expect(rowing).toEqual([]);
    }
    expect(most).toBeLessThan(0.2);
    // Their people stay with them.
    expect(traffic.boats.filter(({ away }) => !away).every(({ manned }) => manned)).toBe(true);
    const gone = traffic.boats.map((boat) => boat.gone);
    while (storm.time > 0 && storm.time < people.out + 30) {
      weather();
      step();
    }
    for (let time = 0; time < 60; time += DT) step();
    expect(traffic.boats.every((boat, index) => boat.gone > (gone[index] ?? 0))).toBe(true);
    expect(ferry?.laidUp).toBe(false);
  });

  it('fetch nobody, and say so', () => {
    const { traffic, lift, player, weather, step, standAt } = stormyRiver(60);
    weather();
    step();
    standAt('north');
    expect(lift.distanceFrom(player.position)).toBe(Infinity);
    expect([lift.attended, lift.line]).toEqual([true, 'storm']);
    traffic.call('north', player.position);
    step();
    expect(traffic.boats.some(({ errand }) => errand?.fetches)).toBe(false);
  });

  it('bring whoever sits in one ashore, and stay there with them', () => {
    const { traffic, lift, player, storm, step, until, weather, standAt } = stormyRiver(60);
    // It lets the storm wait until somebody is out on the river.
    storm.end();
    until(
      'a boat to get into',
      () => {
        standAt('village');
        return lift.action === 'lift' && lift.distanceFrom(player.position) < Infinity;
      },
      120,
    );
    lift.interact(player);
    const boat = traffic.boats[lift.index ?? -1];
    if (!boat) throw new Error('Not in a boat');
    until('it leaves', () => !boat.moored, 20);
    for (let time = 0; time < 3; time += DT) step();
    storm.begin(7);
    const took = until('ashore', () => !lift.active, 70, weather);
    expect(took).toBeLessThan(rain.until);
    expect(boat.boarded).toBe(false);
    const { gone } = boat;
    while (storm.time < people.out - 1) {
      weather();
      step();
    }
    expect(boat.gone).toBe(gone);
  });

  it('let whoever has only just got in get out again', () => {
    const { traffic, lift, player, storm, step, until, weather, standAt } = stormyRiver(60);
    storm.end();
    until(
      'a boat to get into',
      () => {
        standAt('village');
        return lift.action === 'lift' && lift.distanceFrom(player.position) < Infinity;
      },
      120,
    );
    lift.interact(player);
    expect(lift.active).toBe(true);
    storm.begin(7);
    weather();
    step();
    expect(lift.active).toBe(false);
    expect(player.position.distanceTo(berthOf('village').ashore)).toBeLessThan(4);
    expect(traffic.boats.some(({ laden }) => laden)).toBe(false);
  });
});

describe('the ferry in a storm', () => {
  /** Has the ferry go on for so long, with somebody there. */
  const wait = (ferry: ReturnType<typeof launchFerry>, who: Traveller, seconds: number): void => {
    for (let time = 0; time < seconds; time += DT) {
      ferry.distanceFrom(who.position);
      ferry.update(DT, who);
    }
  };
  const at = ({ x, z }: { x: number; z: number }): Traveller => {
    const who = new Traveller();
    who.position.set(x, 0, z);
    return who;
  };

  it('lies at the landing until it is over, and takes nobody', () => {
    const ferry = launchFerry();
    const who = at(village.board);
    ferry.stormy = true;
    wait(ferry, who, 74);
    expect([ferry.crossing, ferry.side, ferry.laidUp]).toEqual([false, 'village', true]);
    expect(ferry.distanceFrom(who.position)).toBe(Infinity);
    expect([ferry.attended, ferry.line]).toEqual([true, 'storm']);
    // Nobody sits in it: they wait ashore, all of them.
    expect(ferry.crew.passengers.every(({ aboard }) => !aboard)).toBe(true);
    ferry.stormy = false;
    wait(ferry, who, 0.1);
    expect(ferry.distanceFrom(who.position)).toBeLessThan(Infinity);
    ferry.interact(who);
    let leaps = 0;
    for (let time = 0; time < 12 && !ferry.crossing; time += DT) {
      ferry.update(DT, who);
      for (const { position, previousPosition } of ferry.crew.passengers)
        leaps = Math.max(leaps, position.distanceTo(previousPosition));
    }
    // They come aboard on foot, and then it goes.
    expect(leaps).toBeLessThan(0.12);
    expect(ferry.crossing).toBe(true);
  });

  it('waits for the ferryman, who has gone under a roof', () => {
    const ferry = launchFerry();
    const who = at(village.board);
    ferry.stormy = true;
    wait(ferry, who, 10);
    ferry.crew.ferryman.abed = true;
    wait(ferry, who, 60);
    ferry.stormy = false;
    wait(ferry, who, 20);
    expect([ferry.crossing, ferry.line]).toEqual([false, 'clearing']);
    ferry.crew.ferryman.abed = false;
    wait(ferry, at({ x: 0, z: 0 }), 20);
    expect(ferry.crossing).toBe(true);
  });

  it('does not cast off with whoever sits in it already, but hurries over if it is out there', () => {
    const ferry = launchFerry();
    const who = at(village.board);
    wait(ferry, who, 1);
    ferry.interact(who);
    expect(ferry.active).toBe(true);
    ferry.stormy = true;
    wait(ferry, who, DT);
    expect([ferry.active, ferry.crossing]).toEqual([false, false]);
    ferry.stormy = false;
    wait(ferry, who, 0.1);
    ferry.interact(who);
    wait(ferry, who, 14);
    expect(ferry.crossing).toBe(true);
    ferry.stormy = true;
    wait(ferry, who, 1);
    expect(ferry.line).toBe('race');
    let took = 1;
    for (; ferry.crossing && took < 60; took += DT) wait(ferry, who, DT);
    // Eighty-five meters: hardly anybody gets wet.
    expect(took).toBeLessThan(rain.from + rain.pours + 2);
    expect(ferry.active).toBe(false);
    expect(
      Math.hypot(who.position.x - islet.ashore.x, who.position.z - islet.ashore.z),
    ).toBeLessThan(1);
    expect(FERRY_CONFIG.storm.haste).toBeGreaterThan(1);
  });

  it('hears whoever calls from the other side only when the rain is over', () => {
    const ferry = launchFerry();
    const who = at(islet.board);
    wait(ferry, who, 1);
    ferry.interact(who);
    ferry.stormy = true;
    wait(ferry, who, 60);
    expect([ferry.crossing, ferry.line]).toEqual([false, 'storm']);
    ferry.stormy = false;
    wait(ferry, who, 12);
    expect(ferry.crossing || ferry.side === 'islet').toBe(true);
  });
});

describe('whoever waits for the ferry when a storm comes up', () => {
  const { world, nav } = createNeighborhoodNav();
  const roads = createHomeRoads(world, nav.graph);
  const shelters = createShelters(world, roads);

  it.each([5, 30])('runs for a roof, and is back when it is over (%s s after mooring)', (lead) => {
    const ferry = launchFerry();
    const { crew } = ferry;
    const { passengers } = crew;
    crew.homeward = { roads, doors: new DoorWatch(), shelters };
    crew.isSeen = crew.isMissed = () => true;
    const nobody = new Traveller();
    let farthest = 0;
    const run = (seconds: number): void => {
      for (let time = 0; time < seconds; time += DT) {
        ferry.update(DT, nobody);
        if (ferry.crossing) continue;
        for (const { position, previousPosition } of passengers)
          farthest = Math.max(farthest, position.distanceTo(previousPosition));
      }
    };
    run(lead);
    ferry.stormy = true;
    // Those in the boat are over the river first.
    run(60);
    expect(ferry.crossing).toBe(false);
    for (const { dry, abed, x, z } of passengers) {
      expect(dry).toBe(true);
      expect(abed || shelters.isCovered(x, z)).toBe(true);
    }
    const { side } = ferry;
    ferry.stormy = false;
    run(1);
    // It waits for them, and then goes on with its round.
    expect([ferry.laidUp, crew.sheltering]).toEqual([true, true]);
    run(45);
    expect([ferry.laidUp, crew.sheltering]).toEqual([false, false]);
    expect(passengers.every(({ dry, abed }) => !dry && !abed)).toBe(true);
    run(30);
    expect(ferry.crossing || ferry.side !== side).toBe(true);
    // No more than a step at once.
    expect(farthest).toBeLessThan(0.12);
  });
});
