// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { FIND_COUNT, SEAT_COUNT } from '../../shared/village';
import { seatOf } from '../../src/data/company';
import { KEEPSAKE_IDS } from '../../src/data/collectibles';
import { LESSON_IDS } from '../../src/data/missions';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { STORY_FLAGS } from '../../src/data/storyFlags';
import { NEIGHBORHOOD_HOME } from '../../src/game/world/neighborhood/home';
import { NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import { reportWith } from './fakeRoom';
import { DT, together } from './roomPlay';

/** The hamlet as xóm chung, with strangers at so many meters to the east of the spawn. */
function amongStrangers(...distances: number[]) {
  const game = together(3);
  game.room.open = true;
  game.room.clock = 300;
  const guests = distances.map((distance, index) => {
    const seat = index < 3 ? index : index + 1;
    const guest = game.invite(seat, `Bạn ${String(seat)}`);
    const { x, z } = NEIGHBORHOOD_SPAWN;
    guest.track.push(reportWith({ time: 1, x: x + distance, z, y: 0, grounded: 1 }));
    return guest;
  });
  return { ...game, guests };
}

describe('playing among strangers in xóm chung', () => {
  it('shows only the nearest of them on the compass, and reads the names of those close by', () => {
    const { run, compass, scene } = amongStrangers(30, 80, 6, 10, 90, 20, 15);
    run(0.6);
    const shown = compass.at(-1)?.friends ?? [];
    expect(shown.map(({ seat }) => seat)).toEqual([0, 2, 4, 6, 7]);
    const info = scene.debugInfo();
    expect(info['friend2.nameless']).toBe(false);
    expect(info['friend5.nameless']).toBe(true);
  });

  it('has the time of the village, whatever the clocks of the others say', () => {
    const { run, room, scene, guests } = amongStrangers(5);
    guests[0]?.track.push(reportWith({ time: 2, clock: 2, hold: 2 }));
    run(0.5);
    expect(scene.debugInfo()['day.time']).toBeCloseTo(300, 0);
    room.clock = 700;
    run(DT);
    expect(scene.debugInfo()['day.time']).toBeCloseTo(700, 0);
  });

  it('leaves everybody their own house: nobody walks through that of the player', () => {
    const { run, scene, guests, figures, compass } = amongStrangers(5, 8);
    const { bed, floor } = NEIGHBORHOOD_HOME;
    guests[0]?.track.push(
      reportWith({ time: 1.05, x: bed.out.x, z: bed.out.z, y: floor, home: 7, garden: 5 }),
    );
    run(0.6);
    expect(figures().map(({ visible }) => visible)).toEqual([false, true]);
    expect(compass.at(-1)?.friends.map(({ seat }) => seat)).toEqual([1]);
    // And it looks as the player has furnished it, with their name at the gate.
    expect(scene.debugInfo()).toMatchObject({ 'home.visiting': false, 'home.name': 'Tí' });
  });

  it('does not share what anybody finds for the story, as friends do', () => {
    const { run, room, progress, guests } = amongStrangers(5);
    for (const lesson of LESSON_IDS) progress.learn(lesson);
    for (const id of KEEPSAKE_IDS.slice(0, 3)) progress.collect(id);
    for (const challenge of ['shortcut-run', 'bong'] as const)
      progress.recordChallenge(challenge, 100);
    for (const flag of STORY_FLAGS.slice(0, STORY_FLAGS.indexOf('photo-mended') + 1))
      progress.mark(flag);
    const everything = 2 ** FIND_COUNT - 1;
    const find = (time: number): void => {
      guests[0]?.track.push(reportWith({ time, finds: 0 }));
      run(0.3);
      guests[0]?.track.push(reportWith({ time: time + 0.5, finds: everything }));
      run(0.5);
    };
    find(2);
    expect(progress.hasFlag('carving-egrets')).toBe(false);
    room.open = false;
    find(4);
    expect(progress.hasFlag('carving-egrets')).toBe(true);
  });

  it('has a place in a boat for each who comes along, whatever their seats in the village', () => {
    const { scene, run, guests, room } = amongStrangers(5, 6, 7, 8, 9, 10);
    // Seats that would be the same place if it went by them.
    const seats = [1, 5, 7, 9, 13, 15];
    room.friends = guests.map((guest, index) => ({ ...guest, seat: seats[index] ?? 0 }));
    for (const [index, aboard] of [{ afloat: 1 }, { lift: 1 }].entries()) {
      for (const more of [0, 0.2, 0.4])
        for (const { track } of guests)
          track.push(reportWith({ time: 2 + index + more, afloat: 0, lift: 0, ...aboard }));
      run(1.6);
      const info = scene.debugInfo();
      const spots = seats.map((seat) =>
        ['x', 'y', 'z'].map((axis) => Number(info[`friend${String(seat)}.${axis}`])),
      );
      // Five find room in a boat of the river, and six on the ferry.
      const most = 'lift' in aboard ? 5 : 6;
      for (const [one, spot] of spots.slice(0, most).entries())
        for (const other of spots.slice(one + 1, most)) {
          const apart = Math.hypot(...spot.map((value, axis) => value - (other[axis] ?? 0)));
          expect(apart, JSON.stringify([aboard, spot, other])).toBeGreaterThan(0.35);
        }
    }
  });

  it('gives each of sixteen a spot at the gate, with room to stand, and their bicycle one', () => {
    const { scene, run, room, told } = together();
    room.open = true;
    const spots = Array.from({ length: SEAT_COUNT }, (_, seat) => {
      room.seat = seat;
      scene.respawnPlayer();
      const before = scene.debugInfo();
      run(0.3);
      const { x, z, y, grounded } = scene.debugInfo();
      expect([x, z, grounded], String(seat)).toEqual([before.x, before.z, true]);
      expect(Math.abs(Number(y))).toBeLessThan(0.1);
      const { side, back } = seatOf(seat);
      expect(x).toBeCloseTo(NEIGHBORHOOD_SPAWN.x + side);
      expect(z).toBeCloseTo(NEIGHBORHOOD_SPAWN.z + back);
      const motion = told.at(-1)?.motion;
      return { x: Number(x), z: Number(z), bicycle: motion?.bicycleX ?? 0 };
    });
    for (const [index, one] of spots.entries())
      for (const other of spots.slice(index + 1)) {
        expect(Math.hypot(one.x - other.x, one.z - other.z)).toBeGreaterThan(
          2 * PLAYER_CONFIG.radius,
        );
        expect(Math.abs(one.bicycle - other.bicycle)).toBeGreaterThan(0.7);
      }
  });
});
