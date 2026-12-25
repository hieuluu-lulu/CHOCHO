import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BOAT_COUNT, BOAT_TABLE, WAY_PASSAGE } from '../../shared/village';
import { RIVER_CONFIG } from '../../src/data/river';
import { BoatLift, seatIn } from '../../src/game/pastimes/BoatLift';
import type { Cargo } from '../../src/game/pastimes/Cargo';
import type { PastimeEvent, Performer } from '../../src/game/pastimes/Pastime';
import type { Boat } from '../../src/game/river/Boat';
import { RiverTraffic } from '../../src/game/river/RiverTraffic';
import { RIVER_BERTHS, RIVER_PLACEMENT } from '../../src/game/world/countryside/riverBerths';

const DT = 1 / 60;
const { lift: CONFIG } = RIVER_CONFIG;

/** Somebody who stands where they are put. */
class Traveller implements Performer {
  readonly position = new Vector3();
  facing = 0;
  readonly horizontalSpeed = 0;

  face(facing: number): void {
    this.facing = facing;
  }

  carry(position: Vector3, _: Vector3, facing: number): void {
    this.placeAt(position, facing);
  }

  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
}

/** A bicycle that is somewhere, and somebody who may be sitting on it. */
class Bicycle implements Cargo {
  riding = false;
  readonly bicycle = { position: new Vector3(0, 0, 0) };
  readonly heard: string[] = [];

  load(): void {
    this.riding = false;
    this.heard.push('load');
  }

  carry(position: Vector3): void {
    this.bicycle.position.copy(position);
  }

  unload({ x, z }: { x: number; z: number }): void {
    this.bicycle.position.set(x, 0, z);
    this.heard.push('unload');
  }

  lend(place: { x: number; z: number }): void {
    this.unload(place);
    this.riding = true;
    this.heard.push('lend');
  }
}

function river() {
  const traffic = new RiverTraffic(RIVER_PLACEMENT, 7);
  const heard: PastimeEvent[] = [];
  const cargo = new Bicycle();
  const lift = new BoatLift(traffic, RIVER_BERTHS, cargo, (event) => heard.push(event));
  const player = new Traveller();
  const step = (): void => {
    if (lift.called) traffic.call(lift.called, player.position);
    traffic.update(DT);
    lift.update(DT, player);
  };
  const until = (what: string, done: () => boolean, seconds: number, each?: () => void): number => {
    for (let time = 0; time < seconds; time += DT) {
      if (done()) return time;
      each?.();
      step();
    }
    throw new Error(`${what}: not within ${String(seconds)} seconds`);
  };
  /** Waits on a wharf until there is a boat that goes there, and gets in. */
  const board = (id: string, target: string): Boat => {
    until(
      `a boat from ${id}: ${target}`,
      () =>
        RIVER_BERTHS.filter((berth) => berth.id === id).some(({ ashore }) => {
          player.position.copy(ashore);
          lift.distanceFrom(player.position);
          return lift.action === 'lift' && lift.target === target;
        }),
      300,
    );
    lift.interact(player);
    const boat = traffic.boats[lift.index ?? -1];
    if (!boat) throw new Error('Not in a boat');
    return boat;
  };
  return { traffic, lift, player, cargo, heard, step, until, board };
}

describe('a lift on a boat of the river', () => {
  it('is to be had on every wharf, before anybody gets tired of waiting', () => {
    const { traffic, step } = river();
    const calls = new Map(['village', 'north', 'south'].map((id) => [id, 0]));
    const longest = new Map(calls);
    for (let time = 0; time < 1200; time += DT) {
      step();
      for (const [id, waited] of calls) {
        const lies = traffic.boats.some(
          (boat) =>
            boat.moored &&
            RIVER_BERTHS.some(
              (berth) =>
                berth.id === id && Math.hypot(boat.x - berth.boat.x, boat.z - berth.boat.z) < 0.5,
            ),
        );
        calls.set(id, lies ? 0 : waited + DT);
        longest.set(id, Math.max(longest.get(id) ?? 0, lies ? 0 : waited + DT));
      }
    }
    for (const [id, waited] of longest) expect(waited, id).toBeLessThan(100);
  }, 30000);

  it.each([
    ['village', 'north'],
    ['north', 'village'],
    ['village', 'south'],
    ['south', 'village'],
  ])('goes from the %s wharf to the %s one', (from, to) => {
    const { lift, player, heard, until, board } = river();
    const boat = board(from, to);
    expect([lift.active, lift.carries, lift.line, lift.action]).toEqual([
      true,
      'paddling',
      'board',
      null,
    ]);
    // It does not lie there for long once somebody has got in.
    until('it leaves', () => !boat.moored, CONFIG.settle + 12);
    expect([lift.line, lift.action]).toEqual(['leave', 'paddle']);
    const lines = new Set<string>();
    const seat = new Vector3();
    until(
      'it is over',
      () => !lift.active,
      110,
      () => {
        lines.add(lift.line);
        expect(player.position.distanceTo(seatIn(boat, 0, seat))).toBeLessThan(0.12);
      },
    );
    expect([...lines]).toEqual(expect.arrayContaining(['leave', 'sail', 'arrive']));
    const landed = RIVER_BERTHS.filter(({ id }) => id === to);
    expect(
      landed.some(({ ashore }) => player.position.distanceTo(new Vector3().copy(ashore)) < 0.01),
    ).toBe(true);
    expect(heard).toEqual(['cast-off', 'moored']);
    expect(boat.boarded).toBe(false);
  });

  it('stows the bicycle in the hold: under the roof and between the sides, never on top', () => {
    const { lift, cargo, player, until, board } = river();
    cargo.riding = true;
    cargo.bicycle.position.copy(player.position);
    const boat = board('village', 'north');
    until('it leaves', () => !boat.moored, 15);
    let [lowest, highest, farthest] = [Infinity, -Infinity, 0];
    until(
      'it is over',
      () => !lift.active,
      110,
      () => {
        const { x, y, z } = cargo.bicycle.position;
        [lowest, highest] = [Math.min(lowest, y), Math.max(highest, y)];
        farthest = Math.max(farthest, Math.hypot(x - boat.x, z - boat.z));
      },
    );
    // Its wheels stand on the boards, and its handlebars are lower than the roof is high.
    expect(lowest).toBeGreaterThan(-0.1);
    expect(highest).toBeLessThan(0.35);
    expect(farthest).toBeLessThan(1);
    expect(cargo.heard).toEqual(['load', 'unload', 'lend']);
  });

  it('never rows about and comes back: whoever gets in anywhere is taken over the river', () => {
    const isVillage = (id: string | null): boolean => id === 'village' || id === 'ferry-village';
    for (const route of ['upriver', 'downriver', 'over', 'across'])
      for (const place of [0, 1]) {
        const { traffic, lift, player, until } = river();
        const boat = traffic.boats.filter(({ plan }) => plan.route === route)[place];
        if (!boat) throw new Error('No such boat');
        until('it lies at a landing of its round', () => boat.moored && boat.stay > 2, 300);
        const from = traffic.landingOf(boat);
        const berth = RIVER_BERTHS.reduce((best, one) =>
          Math.hypot(one.boat.x - boat.x, one.boat.z - boat.z) <
          Math.hypot(best.boat.x - boat.x, best.boat.z - boat.z)
            ? one
            : best,
        );
        player.position.copy(berth.ashore);
        lift.distanceFrom(player.position);
        const { target } = lift;
        expect(isVillage(target), `${route} from ${from ?? ''}`).toBe(!isVillage(from));
        lift.interact(player);
        until('it is over', () => !lift.active, 110);
        expect(traffic.landingOf(boat)).toBe(target);
        // Then it goes back to where it trades.
        until('it is on its round again', () => !boat.strays && !boat.moored, 240);
        expect(boat.route).toBe(boat.round);
      }
  }, 30000);

  it('says how far it still is, and why the boat stands still when it lets somebody past', () => {
    const { traffic, lift, player, step, until, board } = river();
    const boat = board('village', 'north');
    expect(lift.count).toBeNull();
    until('it leaves', () => !boat.moored, 15);
    const counts: number[] = [];
    until(
      'it is almost there',
      () => boat.toBerth < 30,
      60,
      () => {
        if (counts.at(-1) !== lift.count) counts.push(lift.count ?? 0);
      },
    );
    expect(counts[0]).toBeGreaterThan(70);
    expect(counts.every((count) => count % 5 === 0)).toBe(true);
    // Somebody lies right across its bows.
    const other = traffic.boats.find((one) => one !== boat && one.plan.craft === 'market');
    if (!other) throw new Error('Nobody else');
    const ahead = { x: 0, z: 0 };
    boat.route.at(boat.along + 5, ahead);
    const lines = new Set<string>();
    for (let time = 0; time < 1.9; time += DT) {
      Object.assign(other, ahead, { stay: 5, yaw: boat.yaw + Math.PI / 2 });
      step();
      lift.distanceFrom(player.position);
      lines.add(lift.line);
    }
    expect([...lines].at(-1)).toBe('yield');
  });

  it('goes faster for whoever rows along, up to a point, and for a while', () => {
    const trip = (rows: boolean): number => {
      const { lift, player, until, board } = river();
      const boat = board('village', 'north');
      until('it leaves', () => !boat.moored, 15);
      return until(
        'it is over',
        () => !lift.active,
        110,
        () => {
          if (!rows) return;
          lift.interact(player);
          expect(lift.gauge ?? 0).toBeLessThanOrEqual(1);
          expect(boat.haste).toBeLessThanOrEqual(CONFIG.most);
        },
      );
    };
    const [idle, eager] = [trip(false), trip(true)];
    expect(eager).toBeLessThan(idle * 0.85);
    // One hand after the other: holding the button down, as it were, is no faster.
    const { lift, player, heard, until, board } = river();
    const boat = board('village', 'north');
    until('it leaves', () => !boat.moored, 15);
    for (let press = 0; press < 5; press += 1) lift.interact(player);
    expect(heard.filter((event) => event === 'paddle')).toHaveLength(1);
    expect(lift.strokes).toBe(1);
  });

  it('is told of on a wharf, and not on the bank', () => {
    const { lift, player, step } = river();
    const [berth] = RIVER_BERTHS;
    if (!berth) throw new Error('No berth');
    player.position.copy(berth.ashore);
    const lines = new Set<string>();
    for (let time = 0; time < 240; time += DT) {
      step();
      const distance = lift.distanceFrom(player.position);
      expect(lift.attended).toBe(lift.action === 'hail');
      if (!lift.attended) continue;
      lines.add(lift.line);
      // Where a boat lies at the other end there is no need to call for one.
      expect(distance < Infinity).toBe(lift.line !== 'there');
    }
    expect([...lines].sort()).toEqual(['comes', 'there', 'wait']);
    player.position.set(berth.ashore.x + 12, 0, berth.ashore.z);
    expect(lift.distanceFrom(player.position)).toBe(Infinity);
    expect(lift.attended).toBe(false);
  });

  it('has a seat of its own for each of four friends', () => {
    const { traffic } = river();
    for (const boat of traffic.boats) {
      const seats = [0, 1, 2, 3].map((seat) => seatIn(boat, seat, new Vector3()));
      seats.forEach((one, index) => {
        for (const other of seats.slice(index + 1))
          expect(one.distanceTo(other)).toBeGreaterThan(0.5);
      });
    }
  });

  it('is over when the player is put back at the gate', () => {
    const { lift, board } = river();
    const boat = board('south', 'village');
    lift.leave();
    expect(lift.active).toBe(true);
    lift.reset();
    expect([lift.active, boat.boarded]).toEqual([false, false]);
  });
});

describe('the boats in another window', () => {
  it('are where the window that keeps them has them, whatever way they go', () => {
    expect(RIVER_PLACEMENT.boats).toHaveLength(BOAT_COUNT);
    const [here, there] = [river(), new RiverTraffic(RIVER_PLACEMENT, 99)];
    const rows = here.traffic.boats.map(() => BOAT_TABLE.create());
    here.board('south', 'village');
    const caller = RIVER_BERTHS.find(({ id }) => id === 'ferry-islet');
    if (!caller) throw new Error('No such landing');
    let strayed = false;
    for (let time = 0; time < 60; time += DT) {
      // Somebody else calls, for whom one of them leaves its round.
      here.traffic.call(caller.id, caller.ashore);
      here.step();
      here.traffic.boats.forEach((boat, place) => {
        const row = rows[place];
        if (row) boat.describeTo(row);
      });
      const told = rows.map((row) => BOAT_TABLE.read(BOAT_TABLE.write(row)) ?? row);
      there.update(DT, told);
      there.boats.forEach((boat, place) => {
        const mine = here.traffic.boats[place];
        if (!mine) throw new Error('No such boat');
        expect(Math.hypot(boat.x - mine.x, boat.z - mine.z)).toBeLessThan(0.01);
        expect(boat.moored).toBe(mine.moored);
      });
      strayed ||= rows.some(({ way }) => way === WAY_PASSAGE);
    }
    expect(strayed).toBe(true);
    // Whoever kept them has left: they go on from where they are.
    const before = there.boats.map(({ x, z }) => ({ x, z }));
    there.update(DT);
    there.boats.forEach(({ x, z }, place) => {
      expect(Math.hypot(x - (before[place]?.x ?? 0), z - (before[place]?.z ?? 0))).toBeLessThan(
        0.12,
      );
    });
  });
});
