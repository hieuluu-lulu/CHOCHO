// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LESSON_IDS } from '../../src/data/missions';
import { HOME_PLANS } from '../../src/game/world/neighborhood/homePlans';
import { actionsWith } from './actionsWith';
import { DT, openWindow, twoWindows, type GameWindow } from './twoWindows';

vi.setConfig({ testTimeout: 240_000 });

const open: (() => void)[] = [];
afterEach(() => {
  for (const close of open.splice(0)) close();
});

const [byTheGate, first] = HOME_PLANS;
if (!byTheGate || !first) throw new Error('No houses');
const [stool, nextStool] = first.meal.stools;
if (!stool || !nextStool) throw new Error('No table');

/** On their feet behind one of the stools at the table of the first house in the lane. */
const behind = ({ x, z, table, floor = 0 }: typeof stool) => ({
  spawn: { x: x + (x - table.x) * 0.9, y: floor, z: z + (z - table.z) * 0.9, yaw: 0 },
});

const ask = ({ scene }: GameWindow, name: string): unknown => scene.debugInfo()[name];
const housesOf = (window: GameWindow): unknown[] => [
  ask(window, 'home.house'),
  ask(window, 'home.friends'),
];
const press = { interactPressed: true };

describe('friends who each have a house, window by window', () => {
  it('see one another’s home, and only whoever lives there sits down to dinner', async () => {
    // Tí opens the room and lives by the gate; he is a guest in the kitchen of Na.
    const { ti, na, step, run, until, dispose } = await twoWindows(
      behind(nextStool),
      [],
      behind(stool),
    );
    open.push(dispose);
    for (const { progress } of [ti, na]) {
      for (const lesson of LESSON_IDS) progress.learn(lesson);
      progress.clock.restore({ day: 1, time: 610 });
    }
    na.progress.furnishings.add('clock');
    na.progress.garden.sow(1, 'tomato');
    run(1);
    expect(housesOf(ti)).toEqual(['home', 'friend-1:Na']);
    expect(housesOf(na)).toEqual(['friend-1', 'home:Tí']);
    // Her taste and her garden are at her own house in his window too.
    expect(ask(ti, 'friend-1.furnished')).toBe(na.progress.furnishings.code);
    expect(ask(ti, 'friend-1.garden')).toBe(na.progress.garden.code);
    expect(ask(na, 'home.furnished')).toBe(ti.progress.furnishings.code);

    // The same table: dinner for her, and for him a word that his own mother waits at home.
    expect(ask(na, 'prompt')).toBe('dine');
    expect(ask(ti, 'prompt')).not.toBe('dine');
    until(
      'he is told whose dinner that is',
      () => ['visit-table', 'visit-dinner'].includes(String(ask(ti, 'life.word')).slice(12)),
      12,
    );
    step(press, press);
    until('her mother sits down with her', () => ask(na, 'meal.company') === true, 12);
    expect(ask(na, 'pastime')).toBe('meal');
    expect(ask(ti, 'pastime')).not.toBe('meal');
    expect(ask(ti, 'friend-1.mother')).toBe('table');

    // She gets up, and so does her mother, in both windows.
    until('she is up', () => ask(na, 'pastime') !== 'meal', 6, {}, { moveY: 1 });
    until('her mother is back', () => ask(ti, 'friend-1.mother') === 'post', 12);
    expect(ask(na, 'meal.mother')).toBe(false);
  });

  it('keep it while others come and go, whoever opened the room', async () => {
    const { ti, na, run, wires, dispose } = await twoWindows();
    open.push(dispose);
    const bi = openWindow(wires.open, {}, []);
    open.push(() => {
      bi.room.leave();
      bi.scene.dispose();
    });
    const code = ti.room.getSnapshot().code ?? '';
    expect(await bi.room.join(code, 'Bi')).toBe(true);
    bi.room.setAway(false);
    const goOn = (seconds: number): void => {
      for (let time = 0; time < seconds; time += DT) {
        run(DT);
        bi.scene.update(DT, actionsWith({}));
        bi.scene.interpolate(1);
      }
    };
    goOn(1);
    expect(housesOf(ti)).toEqual(['home', 'friend-1:Na,friend-2:Bi']);
    expect(housesOf(na)).toEqual(['friend-1', 'home:Tí,friend-2:Bi']);
    expect(housesOf(bi)).toEqual(['friend-2', 'home:Tí,friend-1:Na']);

    // The one in the middle leaves, and lives by the gate again, alone.
    na.room.leave();
    goOn(1);
    expect(housesOf(ti)).toEqual(['home', 'friend-2:Bi']);
    expect(housesOf(bi)).toEqual(['friend-2', 'home:Tí']);
    expect(housesOf(na)).toEqual(['home', '']);
    expect(ask(na, 'life.word')).toBe('self:moved-back');

    // Then the one who opened it: the others stay where they are.
    ti.room.leave();
    goOn(1);
    expect(housesOf(bi)).toEqual(['friend-2', '']);
    expect(housesOf(ti)).toEqual(['home', '']);

    // Whoever comes back gets a house that is free, the same for both of them.
    expect(await na.room.join(code, 'Na')).toBe(true);
    na.room.setAway(false);
    goOn(1);
    const seat = na.room.seat ?? -1;
    const house = HOME_PLANS[seat]?.id ?? '';
    expect(housesOf(na)).toEqual([house, 'friend-2:Bi']);
    expect(housesOf(bi)).toEqual(['friend-2', `${house}:Na`]);
  });
});
