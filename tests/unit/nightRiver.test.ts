import { describe, expect, it } from 'vitest';
import { DoorWatch } from '../../src/game/systems/DoorWatch';
import { createHomeRoads } from '../../src/game/world/neighborhood/homeRoads';
import { createNeighborhoodNav } from './neighborhoodMap';
import { berthOf, DT, launchFerry, playRiver, Traveller } from './riverPlay';

describe('the landing at night', () => {
  it('has every boat tied up, or gone home, once it is closed', () => {
    const { traffic, run } = playRiver({ withFerry: true });
    run(60);
    traffic.night.closed = true;
    run(1);
    // Nobody looks: all of it has happened already.
    for (const boat of traffic.boats) {
      expect(boat.rests || boat.away).toBe(true);
      expect(boat.manned && !boat.away).toBe(false);
    }
    const lying = traffic.boats.filter(({ rests }) => rests);
    expect(lying.length).toBeGreaterThan(3);
    lying.forEach((boat, index) => {
      for (const other of lying.slice(index + 1))
        expect(Math.hypot(boat.x - other.x, boat.z - other.z)).toBeGreaterThan(3);
    });
    const spots = traffic.boats.map(({ x, z }) => [x, z]);
    run(120);
    expect(traffic.boats.map(({ x, z }) => [x, z])).toEqual(spots);
  });

  it('lets them row in, before the eyes of whoever stands there', () => {
    const { traffic, run } = playRiver({ withFerry: true });
    run(60);
    const { x, z } = berthOf('village').ashore;
    const isSeen = (a: number, b: number): boolean => Math.hypot(a - x, b - z) < 78;
    traffic.night.isSeen = isSeen;
    traffic.night.closed = true;
    let most = 0;
    run(300, () => {
      for (const boat of traffic.boats) {
        // Nobody leaps anywhere, or disappears, while they can be seen.
        if (!isSeen(boat.x, boat.z) || !isSeen(boat.previousX, boat.previousZ)) continue;
        expect(boat.away).toBe(false);
        most = Math.max(most, Math.hypot(boat.x - boat.previousX, boat.z - boat.previousZ));
      }
    });
    expect(most).toBeLessThan(0.2);
    expect(traffic.boats.every(({ rests, away }) => rests || away)).toBe(true);
    // Those who row stay as long as somebody looks at them.
    const near = traffic.boats.filter((boat) => isSeen(boat.x, boat.z));
    expect(near.length).toBeGreaterThan(0);
    expect(near.every(({ manned }) => manned)).toBe(true);
  });

  it('is open again in the morning', () => {
    const { traffic, run } = playRiver({ withFerry: true });
    traffic.night.closed = true;
    run(30);
    traffic.night.closed = false;
    const before = traffic.boats.map(({ gone }) => gone);
    run(90);
    traffic.boats.forEach((boat, index) => {
      expect([boat.rests, boat.away, boat.manned]).toEqual([false, false, true]);
      expect(boat.gone).toBeGreaterThan(before[index] ?? 0);
    });
  });

  it('is served again in the morning, also for whoever does not take their eyes off it', () => {
    const { traffic, run, until, player } = playRiver();
    const { x, z } = berthOf('village').ashore;
    traffic.night.closed = true;
    run(30);
    // The boats there have been tied up since the evening, and nobody can come aboard unseen.
    traffic.night.isSeen = (a, b) => Math.hypot(a - x, b - z) < 20;
    traffic.night.closed = false;
    const tied = traffic.boats.filter((boat) => traffic.night.isSeen(boat.x, boat.z));
    expect(tied.length).toBeGreaterThan(0);
    player.position.copy(berthOf('village').ashore);
    const call = (): void => {
      traffic.call('village', player.position);
    };
    run(5, call);
    // An empty boat is not sent for anybody.
    expect(tied.every(({ manned, errand }) => !manned && errand === null)).toBe(true);
    until(
      'a boat with somebody in it',
      () => traffic.lyingAt('village')?.manned === true,
      90,
      call,
    );
  });

  it('fetches nobody, and says so', () => {
    const { traffic, lift, player, step, run, standAt, heard } = playRiver();
    run(5);
    traffic.night.closed = true;
    run(1);
    standAt('village');
    expect(traffic.lyingAt('village')).toBeNull();
    expect(traffic.arrivalAt('village')).toBe(Infinity);
    expect(lift.distanceFrom(player.position)).toBe(Infinity);
    expect(lift.attended).toBe(true);
    expect(lift.line).toBe('night');
    traffic.call('village', player.position);
    step();
    expect(traffic.boats.some(({ errand }) => errand?.fetches)).toBe(false);
    expect(heard).toEqual([]);
  });
});

describe('the ferry at night', () => {
  const nobody = new Traveller();
  const { world, nav } = createNeighborhoodNav();
  const roads = createHomeRoads(world, nav.graph);

  it('takes nobody over from the village, but comes for whoever is stuck on the islet', () => {
    const ferry = launchFerry();
    for (let time = 0; time < 5; time += DT) ferry.update(DT, nobody);
    ferry.hushed = true;
    for (let time = 0; time < 120; time += DT) ferry.update(DT, nobody);
    expect([ferry.side, ferry.resting, ferry.crossing]).toEqual(['village', true, false]);
    const home = new Traveller();
    home.position.copy(ferry.crew.ferryman.position);
    expect(ferry.distanceFrom(home.position)).toBe(Infinity);
    expect(ferry.line).toBe('closed');
  });

  it('has its passengers walk home, by a way that leads through a door or out of the village', () => {
    const ferry = launchFerry();
    const doors = new DoorWatch();
    ferry.crew.homeward = { roads, doors, shelters: null };
    ferry.crew.isSeen = () => true;
    for (let time = 0; time < 5; time += DT) ferry.update(DT, nobody);
    ferry.hushed = true;
    const { passengers } = ferry.crew;
    let [most, opened] = [0, 0];
    for (let time = 0; time < 300; time += DT) {
      ferry.update(DT, nobody);
      doors.update(DT);
      opened = Math.max(opened, doors.count);
      for (const { abed, position, previousPosition } of passengers)
        if (!abed) most = Math.max(most, position.distanceTo(previousPosition));
    }
    // Nobody disappears, or leaps anywhere, while somebody looks.
    expect(most).toBeLessThan(0.12);
    const home = passengers.filter(({ abed }) => abed).length;
    const walked = passengers.filter(({ trip }) => trip).length;
    expect(home + walked).toBeGreaterThanOrEqual(4);
    expect(opened).toBeGreaterThan(home > 0 ? 0 : -1);
    // In the morning, with nobody looking, they are back with the boat.
    ferry.hushed = false;
    ferry.crew.isSeen = () => false;
    for (let time = 0; time < 2; time += DT) ferry.update(DT, nobody);
    expect(passengers.some(({ abed }) => abed)).toBe(false);
  });
});
