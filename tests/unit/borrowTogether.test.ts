// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LOAN_ASKED,
  LOAN_COUNT,
  LOAN_LEFT,
  LOAN_NONE,
  LOAN_RIDDEN,
  lenderOf,
  loanOfSeat,
  loanOfStand,
  standOf,
} from '../../shared/loans';
import { BICYCLE_LEFT, readMotion, writeMotion, type Motion } from '../../shared/motion';
import { SEAT_COUNT, STAND_COUNT } from '../../shared/village';
import { PAINT } from '../../src/game/entities/Bicycle/bicycleModel';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { createFakeAssets } from './fakeAssets';
import { motionWith, reportWith } from './fakeRoom';
import { together } from './roomPlay';
import { twoWindows, type Changes, type GameWindow } from './twoWindows';

// Two whole villages at once: half a minute each on a machine that has nothing else to do.
vi.setConfig({ testTimeout: 240_000 });

const open: { dispose: () => void }[] = [];
afterEach(() => {
  for (const game of open.splice(0)) game.dispose();
});

/** The first of the bicycles before the village hall. */
const HALL = 14;
const PRESS = { interactPressed: true };
const word = ({ hud }: GameWindow): string | undefined => hud().word?.line;
const phase = ({ scene }: GameWindow): string => String(scene.debugInfo()['loan.phase']);
const bicycleOf = ({ read }: GameWindow): readonly [number, number] => [
  read('bicycle.x'),
  read('bicycle.z'),
];

async function play(changes?: Changes) {
  const game = await twoWindows(changes);
  open.push(game);
  const { ti, na, until, step, run } = game;
  /** Na walks up to the bicycle of Tí, from the side where their own is not. */
  const goToTis = (): void => {
    const [[x, z], [ownX, ownZ]] = [bicycleOf(ti), bicycleOf(na)];
    const beyond = 1.2 / Math.hypot(x - ownX, z - ownZ);
    const spot = [x + (x - ownX) * beyond, z + (z - ownZ) * beyond] as const;
    until(
      'Na reaches the bicycle of Tí',
      () => na.hud().prompt?.action === 'borrowFrom',
      15,
      {},
      () => na.towards(...spot),
    );
  };
  /** And rides off on it. */
  const borrowTis = (): void => {
    goToTis();
    step({}, PRESS);
    until('Na has it', () => na.hud().riding, 6);
  };
  return { ...game, goToTis, borrowTis, ti, na, run };
}

describe('the bicycle of a friend', () => {
  it('is lent by their own window, which follows it wherever it goes', async () => {
    const { ti, na, run, goToTis, step, until } = await play();
    const stood = bicycleOf(ti);
    goToTis();
    expect(na.hud().prompt).toEqual({ action: 'borrowFrom', target: 'Tí' });
    step({}, PRESS);
    expect(na.hud().word).toMatchObject({ who: 'you', line: 'bike-ask-friend', name: 'Tí' });
    until('Tí hears of it', () => word(ti) === 'bike-lent', 3);
    expect(ti.hud().word?.name).toBe('Na');
    until('Na has it', () => na.hud().riding, 5);
    run(3, {}, { moveY: 1 });
    // One bicycle, in both windows.
    const [x, z] = bicycleOf(ti);
    expect(Math.hypot(x - stood[0], z - stood[1])).toBeGreaterThan(5);
    expect(Math.hypot(x - na.read('x'), z - na.read('z'))).toBeLessThan(2.5);
    const seen = ti.scene.debugInfo();
    expect([seen['friend1.borrows'], seen['lent.out']]).toEqual([PAINT, true]);
    expect(na.scene.debugInfo()['friend0.lends']).toBe(true);
    // Na's own has not moved, and is told of as well.
    expect(seen['friend1.bicycle']).toBe(BICYCLE_LEFT);
    expect(seen['friend1.loanState']).toBe(LOAN_RIDDEN);
  });

  it('cannot be got onto while it is ridden, and may be taken back as soon as it stands', async () => {
    const { ti, na, run, borrowTis, until, step } = await play();
    borrowTis();
    run(1.5, {}, { moveY: 1 });
    run(1);
    const follow = () => ti.towards(...bicycleOf(ti), true);
    until('Tí stands beside it', () => ti.distanceTo(...bicycleOf(ti)) < 0.9, 15, follow);
    run(0.2);
    expect(ti.hud().prompt?.action).not.toBe('mount');
    step({}, { jumpPressed: true });
    until('Tí may have it', () => ti.hud().prompt?.action === 'mount', 3, follow);
    step(PRESS);
    until('Na hears of it', () => phase(na) === 'none', 3);
    expect(ti.hud().riding).toBe(true);
    expect(ti.read('lent')).toBe(0);
    run(0.5);
    expect(ti.scene.debugInfo()['friend1.borrows']).toBe('');
    expect(na.scene.debugInfo()['friend0.lends']).toBe(false);
  });

  it('has room for its owner, who hops on behind whoever has borrowed it', async () => {
    const { ti, na, run, borrowTis, until, step } = await play();
    borrowTis();
    run(1, {}, { moveY: 1 });
    run(1);
    const follow = () => ti.towards(...bicycleOf(ti), true);
    until('Tí may hop on', () => ti.hud().prompt?.action === 'hop', 15, follow);
    expect(ti.hud().prompt).toEqual({ action: 'hop', target: 'Na' });
    step(PRESS);
    expect([ti.hud().pillion, na.hud().riding]).toEqual([true, true]);
    const from = [na.read('x'), na.read('z')] as const;
    run(2.5, {}, { moveY: 1 });
    expect(na.distanceTo(...from)).toBeGreaterThan(6);
    expect(ti.distanceTo(na.read('x'), na.read('z'))).toBeLessThan(2);
    expect(ti.hud().pillion).toBe(true);
  });

  it('is home at once when its owner is, and whoever sat on it stands there', async () => {
    const { ti, na, run, borrowTis, step, until } = await play();
    const home = bicycleOf(ti);
    borrowTis();
    run(2, {}, { moveY: 1 });
    step({ resetPressed: true });
    until('Na is on foot', () => !na.hud().riding, 3);
    expect(word(na)).toBe('bike-recalled');
    expect(phase(na)).toBe('none');
    const [x, z] = bicycleOf(ti);
    expect(Math.hypot(x - home[0], z - home[1])).toBeLessThan(0.1);
  });

  it('comes back when whoever has it leaves the room, or is not heard of any more', async () => {
    const { ti, na, run, borrowTis, until } = await play();
    const stood = bicycleOf(ti);
    borrowTis();
    run(2, {}, { moveY: 1 });
    expect(
      Math.hypot(ti.read('bicycle.x') - stood[0], ti.read('bicycle.z') - stood[1]),
    ).toBeGreaterThan(3);
    na.room.leave();
    until('it is back', () => ti.read('lent') === 0, 10);
    expect(word(ti)).toBe('bike-home');
    expect(bicycleOf(ti)[0]).toBeCloseTo(stood[0], 3);
    expect(bicycleOf(ti)[1]).toBeCloseTo(stood[1], 3);
  });

  it('comes back when whoever has it goes away for longer than a glance at a menu', async () => {
    const { ti, na, run, borrowTis, until } = await play();
    borrowTis();
    run(1, {}, { moveY: 1 });
    na.room.setAway(true);
    run(1);
    expect(ti.read('lent')).toBe(2);
    until('it is back', () => ti.read('lent') === 0, 10);
    expect(word(ti)).toBe('bike-home');
  });

  it('is handed back beside them, with no more ado', async () => {
    const { ti, na, run, borrowTis, step, until } = await play();
    borrowTis();
    run(1, {}, { moveY: 1 });
    until(
      'Na is beside Tí again',
      () => na.distanceTo(ti.read('x'), ti.read('z')) < 2.4,
      20,
      {},
      () => na.towards(ti.read('x'), ti.read('z')),
    );
    step({}, { jumpPressed: true });
    until('Tí has it back', () => ti.read('lent') === 0, 3);
    expect(word(ti)).toBe('bike-back');
    expect([phase(na), na.hud().riding]).toEqual(['none', false]);
  });
});

describe('two who want the same one', () => {
  it('get one bicycle of the village between them, and one of them is told who was faster', async () => {
    const stand = createNeighborhood(createFakeAssets()).stands[HALL];
    if (!stand) throw new Error('No stand');
    const spawn = { x: stand.x, y: stand.y, z: stand.z + 1, yaw: 0 };
    const { ti, na, run, step, until } = await play({ spawn, stands: [stand] });
    const near = (window: GameWindow) => () =>
      window.hud().prompt?.action === 'borrow' ? {} : window.towards(stand.x, stand.z);
    until(
      'both stand there',
      () => [ti, na].every(({ read }) => read('loan.offer') === loanOfStand(0)),
      10,
      near(ti),
      near(na),
    );
    step(PRESS, PRESS);
    expect([phase(ti), phase(na)]).toEqual(['asks', 'asks']);
    run(3);
    expect([phase(ti), phase(na)]).toEqual(['has', 'none']);
    expect([ti.hud().riding, na.hud().riding]).toEqual([true, false]);
    // In the window of whoever was too late it is not on its stand either, but under the other.
    expect(na.scene.debugInfo()['friend0.borrows']).toBe(stand.color);
    expect(na.read('loan.offer')).not.toBe(loanOfStand(0));
    ti.scene.respawnPlayer();
    run(0.6);
    expect(na.read('friend0.loan')).toBe(LOAN_NONE);
  });

  it('never both get that of a friend: whoever has the lower place in the room does', () => {
    const { scene, run, invite, told } = together(0);
    const { x, z } = here(scene);
    const loan = { loan: loanOfSeat(0), loanState: LOAN_ASKED, x, z };
    const guests = [invite(2, 'Tèo'), invite(1, 'Na')];
    for (let time = 1; time < 8; time += 1) {
      for (const guest of guests) guest.track.push(reportWith({ time: time / 20, ...loan }));
      run(1 / 20);
    }
    run(0.3);
    expect(scene.debugInfo().lent).toBe(2);
    expect(told.at(-1)?.motion.lent).toBe(2);
    // Whoever says that they ride it without having been given it has nothing of it.
    const [other, na] = guests;
    for (let time = 8; time < 40; time += 1) {
      const at = { time: time / 20, x, z, loan: loanOfSeat(0), loanX: x + 3, loanZ: z };
      other?.track.push(reportWith({ ...at, loanState: LOAN_RIDDEN }));
      na?.track.push(reportWith({ ...at, loanState: LOAN_ASKED }));
      run(1 / 20);
    }
    const info = scene.debugInfo();
    expect([info['friend1.borrows'], info['friend2.borrows'], info['lent.out']]).toEqual([
      PAINT,
      '',
      false,
    ]);
  });
});

describe('xóm chung', () => {
  it('has only the bicycles of the village to lend, not those of strangers', () => {
    const { scene, run, invite, room } = together(0);
    const { x, z } = here(scene);
    const stranger = invite(1, 'Na');
    const parked = { x: x + 3, z, bicycle: BICYCLE_LEFT, bicycleX: x + 0.6, bicycleZ: z };
    const push = (from: number, changes: Partial<Motion> = {}): void => {
      for (let time = from; time < from + 10; time += 1) {
        stranger.track.push(reportWith({ time: time / 20, ...parked, ...changes }));
        run(1 / 20);
      }
    };
    push(1);
    expect(scene.debugInfo().prompt).toBe('borrowFrom');
    room.open = true;
    push(11);
    expect(scene.debugInfo().prompt).not.toBe('borrowFrom');
    // Nor does the player's own go to anybody who asks.
    push(21, { loan: loanOfSeat(0), loanState: LOAN_ASKED });
    expect(scene.debugInfo().lent).toBe(0);
    // One of the village is gone from its stand for everybody, and in its own colour.
    push(31, { loan: loanOfStand(HALL), loanState: LOAN_RIDDEN });
    const { color } = createNeighborhood(createFakeAssets()).stands[HALL] ?? {};
    expect(scene.debugInfo()['friend1.borrows']).toBe(color);
  });
});

describe('what is told of it', () => {
  it('names every bicycle by one number', () => {
    for (let stand = 0; stand < STAND_COUNT; stand += 1)
      expect([standOf(loanOfStand(stand)), lenderOf(loanOfStand(stand))]).toEqual([stand, null]);
    for (let seat = 0; seat < SEAT_COUNT; seat += 1)
      expect([standOf(loanOfSeat(seat)), lenderOf(loanOfSeat(seat))]).toEqual([null, seat]);
    expect([standOf(LOAN_NONE), lenderOf(LOAN_NONE)]).toEqual([null, null]);
    expect(loanOfSeat(SEAT_COUNT - 1)).toBe(LOAN_COUNT);
  });

  it('is read as it was written, and is not read at all if it makes no sense', () => {
    const told = (changes: Partial<Motion>): Motion | null => {
      const text = JSON.stringify(writeMotion(motionWith(changes)));
      return readMotion(JSON.parse(text) as unknown);
    };
    const loan = { loan: LOAN_COUNT, loanState: LOAN_LEFT, loanX: -12.5, loanZ: 7.25, lent: 3 };
    expect(told(loan)).toMatchObject(loan);
    for (const nonsense of [
      { loan: LOAN_COUNT + 1 },
      { loan: 1.5 },
      { loan: -1 },
      { loanState: LOAN_LEFT + 1 },
      { lent: SEAT_COUNT + 1 },
      { loanX: Number.NaN },
      { loanY: 1e9 },
    ])
      expect(told(nonsense)).toBeNull();
  });
});

function here(scene: { debugInfo(): Record<string, unknown> }): { x: number; z: number } {
  const info = scene.debugInfo();
  return { x: Number(info.x), z: Number(info.z) };
}
