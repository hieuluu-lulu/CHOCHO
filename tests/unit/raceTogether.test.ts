// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { RACE_RULES } from '../../shared/boatRace';
import { RACE_CONFIG as CONFIG } from '../../src/data/race';
import type { GameBoard } from '../../src/game/GameplayHud';
import { RACE_GROUND as place } from '../../src/game/world/neighborhood/raceGround';
import { twoWindows, type GameWindow } from './twoWindows';

const DT = 1 / 60;
const PRESS = { interactPressed: true };
const ask = ({ scene }: GameWindow, name: string): unknown => scene.debugInfo()[name];
const board = (window: GameWindow): GameBoard | null => window.hud().game;
const gone = (window: GameWindow): number[] =>
  String(ask(window, 'race.gone')).split(' ').map(Number);

/** How far from where they are the other window draws whoever has this place in the room. */
const offIn = (there: GameWindow, seat: number, friend: GameWindow): number =>
  friend.distanceTo(there.read(`friend${String(seat)}.x`), there.read(`friend${String(seat)}.z`));

describe('đua ghe in a room', () => {
  it('seats both in the boats in either window, and goes to whoever keeps the beat', async () => {
    const { ti, na, run, until, dispose } = await twoWindows({
      spawn: { x: place.meeting.x, y: 0, z: place.meeting.z, yaw: Math.PI / 2 },
    });
    run(0.4);
    run(DT, PRESS);
    until('Na hears of it', () => na.hud().prompt?.action === 'joinRace', 2);
    run(DT, {}, PRESS);
    until('Na is in', () => board(na) !== null, 1);
    // One in each boat; into the other one, and back again.
    until('both are seated', () => [ti, na].every((one) => ask(one, 'race.port') !== ''), 9);
    expect(na.hud().pastime?.other).toBe('changeBoat');
    run(DT, {}, { throwPressed: true });
    until('together', () => ask(na, 'race.side') === ask(ti, 'race.side'), 2);
    run(0.4);
    until('out of the boat', () => na.hud().pastime?.other === 'changeBoat', 4);
    run(DT, {}, { throwPressed: true });
    until('one each', () => ask(na, 'race.side') !== ask(ti, 'race.side'), 2);
    until('they leave', () => board(ti)?.phase === 'ready', RACE_RULES.gather);
    until('the drum', () => [ti, na].every((one) => board(one)?.phase === 'race'), 9);
    expect(Number(ask(ti, 'race.aboard'))).toBe(18);
    expect(Number(ask(na, 'race.aboard'))).toBe(18);

    // Tí rows with the drum, and Na does nothing at all.
    let rowed = -1;
    for (let time = 0; time < 70 && board(ti)?.phase === 'race'; time += DT) {
      const beat = ti.read('race.beat');
      const now = ti.read('race.share') >= CONFIG.call - 0.03 && rowed !== beat;
      if (now) rowed = beat;
      run(DT, now ? PRESS : {});
      if (beat !== 8 || !now) continue;
      // The same race in both windows, and either has the other in their seat, not in the river.
      const [one, two] = [gone(ti), gone(na)];
      one.forEach((meters, side) => {
        expect(Math.abs(meters - (two[side] ?? 0))).toBeLessThan(1);
      });
      expect(offIn(ti, 1, na)).toBeLessThan(1);
      expect(offIn(na, 0, ti)).toBeLessThan(1);
    }
    until('both know', () => [ti, na].every((one) => board(one)?.phase === 'gather'), 1);
    expect(ti.hud().pastime?.line).toBe('won');
    expect(na.hud().pastime?.line).toBe('lost');
    expect([ask(ti, 'race.doing'), ask(na, 'race.doing')]).toEqual(['cheers', 'slumps']);
    dispose();
  }, 180_000);
});
