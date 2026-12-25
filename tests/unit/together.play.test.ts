// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOG_COUNT, FERRY } from '../../shared/village';
import type { SpawnPoint } from '../../src/game/entities/Player/PlayerController';
import { insideIslet } from '../../src/game/world/countryside/isletLayout';
import { VILLAGE_WHARF } from '../../src/game/world/countryside/riverLayout';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { twoWindows, type Changes, type GameWindow } from './twoWindows';

// Two whole villages at once: half a minute each on a machine that has nothing else to do.
vi.setConfig({ testTimeout: 120_000 });

const open: { dispose: () => void }[] = [];
afterEach(() => {
  for (const game of open.splice(0)) game.dispose();
});

async function play(changes?: Changes) {
  const game = await twoWindows(changes);
  open.push(game);
  const { ti, na, until, step } = game;
  /** Tí gets on the bicycle, and Na behind Tí. */
  const mountBoth = (): void => {
    const bicycle = (): [number, number] => [ti.read('bicycle.x'), ti.read('bicycle.z')];
    until(
      'Tí reaches the bicycle',
      () => ti.hud().prompt?.action === 'mount',
      10,
      () => ti.towards(...bicycle()),
    );
    step({ interactPressed: true });
    until(
      'Na reaches Tí',
      () => na.hud().prompt?.action === 'hop',
      10,
      {},
      () => na.towards(...bicycle()),
    );
    expect(na.hud().prompt).toEqual({ action: 'hop', target: 'Tí' });
    step({}, { interactPressed: true });
    expect([ti.hud().riding, na.hud().pillion, na.hud().riding]).toEqual([true, true, false]);
  };
  return { ...game, mountBoth };
}

const apart = (one: GameWindow, other: GameWindow): number =>
  one.distanceTo(other.read('x'), other.read('z'));
const at = (x: number, z: number, yaw: number): SpawnPoint => ({ x, y: 0, z, yaw });

describe('two on one bicycle', () => {
  it('takes a friend along, who gets off whenever they like', async () => {
    const { ti, na, run, step, mountBoth } = await play();
    mountBoth();
    const from = ti.read('z');
    run(3, { moveY: 1 });
    expect(from - ti.read('z')).toBeGreaterThan(8);
    // A moment behind, as everything of a friend is, but on the same bicycle.
    expect(apart(ti, na)).toBeLessThan(2);
    expect(na.read('pillion')).toBe(0);
    expect(na.read('speed')).toBeGreaterThan(2);
    expect(ti.read('friend1.aboard')).toBe(1);
    // In Tí's window Na is drawn on Tí's own bicycle, and not where Na was a moment ago.
    expect(ti.read('friend1.x')).toBeCloseTo(ti.read('bicycle.x'), 2);
    expect(ti.read('friend1.z')).toBeCloseTo(ti.read('bicycle.z'), 2);

    step({}, { jumpPressed: true });
    expect(na.hud().pillion).toBe(false);
    const left = [na.read('x'), na.read('z')] as const;
    run(1.5, { moveY: 1 });
    expect(na.distanceTo(...left)).toBeLessThan(0.3);
    expect(apart(ti, na)).toBeGreaterThan(3);
  });

  it('puts the friend down when the rider gets off, or is put back at the gate', async () => {
    const { ti, na, run, step, mountBoth } = await play();
    mountBoth();
    run(1.5, { moveY: 1 });
    run(0.8);
    step({ jumpPressed: true });
    run(0.4);
    expect([ti.hud().riding, na.hud().pillion]).toEqual([false, false]);
    expect(apart(ti, na)).toBeLessThan(2.5);
    // Back on, and off again by way of the gate: nobody is dragged there.
    step({ interactPressed: true });
    run(0.4);
    step({}, { interactPressed: true });
    expect(na.hud().pillion).toBe(true);
    const from = [na.read('x'), na.read('z')] as const;
    step({ resetPressed: true });
    run(0.5);
    expect(na.hud().pillion).toBe(false);
    expect(na.distanceTo(...from)).toBeLessThan(2);
  });
});

describe('the dogs that friends share', () => {
  /** In sight of Vàng, who lies in the yard behind the open gate at the crossroads. */
  const YARD = at(-1.4, -13.4, Math.PI / 2);
  const state = (window: GameWindow, dog = 'vang'): string =>
    String(window.scene.debugInfo()[`${dog}.state`]);

  it('has every dog where the other window has it, and in the same mood', async () => {
    const { ti, na, run, until, step } = await play({ spawn: YARD });
    run(1);
    expect(ti.room.keepers).toHaveLength(DOG_COUNT + 1);
    expect(na.room.keepers).toEqual(ti.room.keepers);
    const together = (): number =>
      Math.hypot(ti.read('vang.x') - na.read('vang.x'), ti.read('vang.z') - na.read('vang.z'));
    expect(together()).toBeLessThan(0.3);
    until(
      'Vàng can be teased by Na',
      () => na.hud().prompt?.action === 'tease',
      6,
      {},
      () => na.towards(-3.6, -14.6),
    );
    step({}, { interactPressed: true });
    until('Vàng is after Na', () => state(na) === 'CHASE_PLAYER', 6);
    expect(na.room.keepers?.[0]).toBe(1);
    until('Tí hears of it', () => ti.hud().plight !== null, 1);
    expect(ti.hud().plight).toEqual({ kind: 'chased', dog: 'Vàng', friend: 'Na' });
    // It is Na's to get away from: Tí is in no game with it.
    expect([na.hud().encounter?.kind, ti.hud().encounter]).toEqual(['escape', null]);
    until('Vàng has Na by the shorts', () => state(na) === 'TUG', 10);
    until('Tí sees it', () => ti.hud().plight?.kind === 'bitten', 1);
    expect([na.read('held'), ti.read('held'), ti.read('friend1.held')]).toEqual([1, 0, 1]);
    until('the cloth gives', () => state(na) === 'COOLDOWN', 5);
    run(0.4);
    expect(state(ti)).toBe('COOLDOWN');
    expect([na.read('torn'), ti.read('torn')]).toEqual([1, 0]);
    expect(ti.hud().plight).toBeNull();
  });

  it('goes for whoever sits behind, and holds the bicycle back until the cloth gives', async () => {
    // Out on the crossroads, with the bicycle right there.
    const crossroads = { spawn: at(0.4, -12, 0), bicycle: { x: -0.6, z: -13, yaw: 0 } };
    const { ti, na, until, step, run, mountBoth } = await play(crossroads);
    mountBoth();
    until('Na can wave at Vàng', () => na.hud().prompt?.action === 'tease', 8);
    step({}, { interactPressed: true });
    until('Vàng is after Na', () => state(na) === 'CHASE_PLAYER', 8);
    expect(na.hud().encounter?.kind).toBe('escape');
    until('Vàng has Na by the shorts', () => state(na) === 'TUG', 10);
    expect(na.hud().pillion).toBe(true);
    until('Tí notices', () => ti.read('friend1.held') === 1, 1);
    // However hard Tí pedals, with a dog at the back the bicycle stays where it is.
    const from = [ti.read('x'), ti.read('z')] as const;
    run(0.5, { moveY: 1, sprint: true });
    expect(ti.distanceTo(...from)).toBeLessThan(0.3);
    until('the cloth gives', () => na.read('torn') === 1, 5);
    run(1.5, { moveY: 1 });
    expect(ti.distanceTo(...from)).toBeGreaterThan(1);
    expect([na.hud().pillion, ti.read('torn')]).toEqual([true, 0]);
  });
});

describe('the ferry that friends share', () => {
  const ferry = NEIGHBORHOOD_PASTIMES.ferry;
  if (!ferry) throw new Error('No ferry');
  const { village, islet } = ferry;
  const LANDING = at(village.board.x + 1.4, village.board.z - 0.5, Math.PI / 2);
  const afloat = (window: GameWindow): boolean => window.hud().pastime?.id === 'ferry';
  const isOver = (window: GameWindow) => (): boolean =>
    window.distanceTo(islet.ashore.x, islet.ashore.z) < 9 && !afloat(window);

  it('takes both across, side by side, whichever window keeps it', async () => {
    const { ti, na, until, step, run } = await play({ spawn: LANDING });
    run(0.5);
    const waits = (window: GameWindow) => (): boolean => window.hud().prompt?.action === 'ferry';
    until('Na can get on', waits(na), 40, {}, () => na.towards(village.board.x, village.board.z));
    // Tí's window keeps the boat, and waits for no more than Na.
    step({}, { interactPressed: true });
    expect(na.hud().pastime?.id).toBe('ferry');
    run(0.5);
    expect(ti.read('friend1.afloat')).toBe(1);
    until('Tí can get on', waits(ti), 5, () => ti.towards(village.board.x, village.board.z));
    step({ interactPressed: true });
    // The first time over its seams leak: each of them sees to that in their own window.
    const leaks = (window: GameWindow): boolean => window.hud().pastime?.line === 'leak';
    until('the boat is out on the river', () => leaks(ti) && leaks(na), 40);
    expect(apart(ti, na)).toBeGreaterThan(0.4);
    expect(apart(ti, na)).toBeLessThan(1.6);
    until('both are over', () => isOver(ti)() && isOver(na)(), 40);
    expect(apart(ti, na)).toBeGreaterThan(0.4);
    for (const { progress } of [ti, na]) expect(progress.hasSecret('same-boat')).toBe(true);

    // Tí looks into the menu: the boat is Na's from now on, and takes Na back as if nothing was.
    ti.room.setAway(true);
    expect(na.room.keepers?.[FERRY]).toBe(1);
    until('Na can get on', waits(na), 40, {}, () => na.towards(islet.board.x, islet.board.z));
    step({}, { interactPressed: true });
    until(
      'Na is back',
      () => !afloat(na) && na.distanceTo(village.board.x, village.board.z) < 5,
      60,
    );
  });

  it('takes two on one bicycle, who ride on together over there', async () => {
    const bicycle = { x: LANDING.x + 1.2, z: LANDING.z, yaw: Math.PI / 2 };
    const { ti, na, until, step, mountBoth } = await play({ spawn: LANDING, bicycle });
    mountBoth();
    until(
      'Tí can ride onto the ferry',
      () => ti.hud().prompt?.action === 'ferry',
      40,
      () =>
        ti.distanceTo(village.board.x, village.board.z) > 1
          ? ti.towards(village.board.x, village.board.z)
          : {},
    );
    step({ interactPressed: true });
    until('Na goes along', () => na.hud().pastime?.id === 'ferry', 2);
    expect(na.hud().pillion).toBe(false);
    until('both are on the bicycle again', () => ti.hud().riding && na.hud().pillion, 60);
    expect(isOver(ti)()).toBe(true);
    expect(apart(ti, na)).toBeLessThan(1);
  });
});

describe('the boats that friends share', () => {
  /** The middle of the head of the wharf by the village: either end is only a step away. */
  const MIDDLE = VILLAGE_WHARF.x - VILLAGE_WHARF.reach - VILLAGE_WHARF.depth * 0.6;
  const WHARF = at(MIDDLE, VILLAGE_WHARF.z, Math.PI / 2);
  const line = (window: GameWindow): string | null => {
    const { pastime } = window.hud();
    return pastime?.id === 'lift' ? pastime.line : null;
  };

  it('fetches whoever calls, also where another window keeps the river, and takes both', async () => {
    const { ti, na, until, step, run } = await play({ spawn: WHARF });
    run(0.5);
    expect(ti.room.keepers?.[FERRY]).toBe(0);
    const nobody = (): boolean => na.hud().prompt?.action === 'hail' && line(na) === 'wait';
    until('there is nobody at the wharf, nor on their way', nobody, 90);
    step({}, { interactPressed: true });
    run(0.6);
    // It is Tí's window that sends one, and Na is told of it.
    const which = ti.read('river.fetching');
    expect(which).toBeGreaterThan(0);
    expect(['called', 'near']).toContain(line(na));

    const offered = (window: GameWindow) => (): boolean => window.hud().prompt?.action === 'lift';
    until('Na can get in', offered(na), 90);
    until('Tí can get in', offered(ti), 5, () => ti.towards(na.read('x'), na.read('z')));
    step({}, { interactPressed: true });
    step({ interactPressed: true });
    run(0.6);
    // The one that was sent is the one they sit in, and it is in the same place for both.
    expect([ti.read('friend1.lift'), na.read('friend0.lift')]).toEqual([which, which]);
    expect(
      Math.hypot(ti.read('x') - na.read('friend0.x'), ti.read('z') - na.read('friend0.z')),
    ).toBeLessThan(0.6);
    until('they are out on the river', () => line(ti) === 'sail' && line(na) === 'sail', 40);
    expect(apart(ti, na)).toBeLessThan(1.8);
    expect(apart(ti, na)).toBeGreaterThan(0.3);
    until('both are over', () => line(ti) === null && line(na) === null, 90);
    for (const { progress } of [ti, na]) expect(progress.hasSecret('same-boat')).toBe(true);
    expect(insideIslet(ti.read('x'), ti.read('z'))).toBeGreaterThan(-14);
    expect(apart(ti, na)).toBeLessThan(4);
  });
});
