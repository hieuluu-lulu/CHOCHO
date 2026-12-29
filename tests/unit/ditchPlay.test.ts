// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DITCH_CONFIG, HAUL_CONFIG, SLIP_CONFIG, SOAK } from '../../src/data/ditch';
import { DITCH } from '../../src/game/world/neighborhood/layout';
import { playAlone, type Alone } from './playAlone';
import { twoWindows, type GameWindow } from './twoWindows';

vi.setConfig({ testTimeout: 180_000 });

const DT = 1 / 60;
/** On the road along the ditch, with the water to the south. */
const ROAD = { x: 34, z: DITCH.north - 3, yaw: Math.PI };
const RUN = { moveY: 1, sprint: true } as const;

const phase = (game: Alone): unknown => game.ask('ditch.phase');
const word = ({ hud }: Alone): string => `${hud().word?.who ?? ''}:${hud().word?.line ?? ''}`;

/** Runs straight at the water until the feet slip. */
function runIn(game: Alone): void {
  game.run(0.3);
  game.until('the feet slip', () => phase(game) === 'teeter', 4, RUN);
}

describe('into the ditch', () => {
  it('takes the player over for a few seconds, and leaves them wet but on dry land', () => {
    const game = playAlone(ROAD);
    const { read, sounds, until, run } = game;
    runIn(game);
    expect(word(game)).toBe('self:slip');
    until('the splash', () => phase(game) === 'under', 2);
    expect(sounds.some(({ cue }) => cue === 'splash')).toBe(true);
    expect(read('ditch.soak')).toBe(SOAK.green);
    let seconds = 0;
    let prompts = 0;
    while (phase(game) !== '' && seconds < 12) {
      run(DT);
      seconds += DT;
      if (game.hud().prompt) prompts += 1;
    }
    expect(seconds).toBeLessThan(12);
    expect(prompts, 'nothing is to be done from down there').toBe(0);
    expect(read('y')).toBeGreaterThan(-0.05);
    // Not again right away, however fast they run at it.
    run(1.2, RUN);
    expect(phase(game)).toBe('');
    // A while later they are dry.
    until('dry clothes', () => read('ditch.soak') === SOAK.dry, 90);
  });

  it('lets whoever steers away again go on at once, and does not count what was held down', () => {
    const game = playAlone(ROAD);
    const { run, until } = game;
    runIn(game);
    // They keep the stick pressed all the way: still they go through all of it.
    until('they sit there', () => phase(game) === 'sit', 3, RUN);
    run(0.9, RUN);
    expect(phase(game)).toBe('sit');
    until('they stand and drip', () => phase(game) === 'drip', 8, RUN);
    run(DITCH_CONFIG.collect + 0.1, { moveY: -1 });
    expect(phase(game)).toBe('');
  });

  it('goes on in a storm as well', () => {
    const game = playAlone(ROAD);
    const { scene, run, until, read } = game;
    run(1);
    until('a storm', () => scene.bring('shower'), 30);
    until('it pours', () => read('storm.time') > 25, 40);
    until('the feet slip', () => phase(game) === 'teeter', 6, RUN);
    until('they are out again', () => phase(game) === '', 12);
    expect(read('y')).toBeGreaterThan(-0.05);
    // Nobody balances along a bank in this weather.
    expect(scene.bring('ditch')).toBe(false);
  });
});

describe('those who see it', () => {
  it('laugh, and somebody close by comes to the edge and pulls them out', () => {
    // Two people have a chat on the other side of the water, before the market.
    const game = playAlone({ ...ROAD, x: 48.5 });
    const { ask, read, until } = game;
    runIn(game);
    until('the splash', () => phase(game) === 'under', 2);
    until('somebody sets off', () => ask('rescue.helper') === true, 2);
    expect(word(game)).toMatch(/^(co|chu|ba|ong):hand$/);
    until('they have them by the hands', () => phase(game) === 'hauled', DITCH_CONFIG.wait);
    until('they are out', () => phase(game) === 'drip', 2);
    // On the side of whoever has pulled.
    expect(read('z')).toBeGreaterThan(DITCH.south);
    expect(read('y')).toBeGreaterThan(-0.05);
    // They have a good laugh about it together, and go back to what they were doing.
    until('nobody is needed any more', () => ask('rescue.helper') === false, 4);
  });

  it('say something about it even if nobody is near enough to help', () => {
    const game = playAlone({ ...ROAD, x: 41 });
    runIn(game);
    game.until('somebody calls out', () => /:(fell|giggle)$/.test(word(game)), 5);
    expect(game.ask('rescue.helper')).toBe(false);
  });
});

describe('a child that slips', () => {
  /** Beside the ditch, looking along it. */
  const BESIDE = { x: 45, z: DITCH.north - 2.4, yaw: -Math.PI / 2 };

  function bring(game: Alone): void {
    game.run(0.5);
    for (let time = 0; time < 40; time += 0.5) {
      if (game.scene.bring('ditch')) return;
      game.run(0.5);
    }
    throw new Error('There was never a place for it');
  }

  it('is pulled out, says thank you, and runs home', () => {
    const game = playAlone(BESIDE);
    const { ask, read, until, towards, hud, run } = game;
    bring(game);
    expect(ask('slip.phase')).toBe('walks');
    until('they slip', () => ask('slip.phase') === 'teeter', 30);
    until('they sit in there', () => ask('slip.phase') === 'sit', 3);
    until('they ask for a hand', () => word(game) === 'kid:stuck', 3);
    until(
      'a hand can be held out',
      () => hud().prompt?.action === 'pullOut',
      12,
      () => towards(read('slip.x'), DITCH.north - 0.7),
    );
    run(DT, { interactPressed: true });
    expect(hud().pastime?.id).toBe('rescue');
    until(
      'the child is out, or the player is in there as well',
      () => ask('slip.phase') === 'drip' || ask('ditch.phase') !== '',
      3,
    );
    if (ask('slip.phase') === 'drip') expect(word(game)).toBe('kid:pulled');
    until('they are on their feet again', () => ask('ditch.phase') === '', 12);
    until('the child has gone home', () => ask('chance.on') === '', 60);
    expect(hud().pastime).toBeNull();
    expect(read('y')).toBeGreaterThan(-0.05);
  });

  it('climbs out by themselves if nobody comes', () => {
    const game = playAlone(BESIDE);
    const { ask, until } = game;
    bring(game);
    until('they sit in there', () => ask('slip.phase') === 'sit', 40);
    until('they climb out', () => ask('slip.phase') === 'climb', SLIP_CONFIG.patience + 3);
    until('they are gone', () => ask('chance.on') === '', 60);
  });
});

describe('a friend in the ditch', () => {
  const open: { dispose: () => void }[] = [];
  afterEach(() => {
    for (const game of open.splice(0)) game.dispose();
  });

  it('is seen there by the other one, who can pull them out', async () => {
    const game = await twoWindows({ spawn: { ...ROAD, y: 0 } });
    open.push(game);
    const { ti, na, run, step, until } = game;
    const at = (window: GameWindow, name: string): unknown => window.scene.debugInfo()[name];
    run(0.5);
    until('Tí falls in', () => at(ti, 'ditch.phase') === 'under', 4, RUN);
    until('Na sees it', () => na.read('rescue.stuck') === 1, 1);
    // Nobody of the village comes: that is for Na to do.
    expect(at(ti, 'rescue.helper')).toBe(false);
    until(
      'Na is at the edge',
      () => na.hud().prompt?.action === 'pullOut',
      6,
      {},
      () => na.towards(ti.read('x'), DITCH.north - 0.6),
    );
    expect(na.hud().prompt?.target).toBe('Tí');
    expect(at(ti, 'ditch.phase'), 'Tí waits for it').toBe('sit');
    step({}, { interactPressed: true });
    expect(na.hud().pastime?.id).toBe('rescue');
    until(
      'one of them is out of it, or both are in it',
      () => at(ti, 'ditch.phase') === 'hauled' || at(na, 'ditch.phase') !== '',
      HAUL_CONFIG.grasps + 1,
    );
    if (at(ti, 'ditch.phase') === 'hauled') {
      until('Tí stands there and drips', () => at(ti, 'ditch.phase') === 'drip', 2);
      // Face to face, and out on Na's side.
      expect(ti.distanceTo(na.read('x'), na.read('z'))).toBeLessThan(1.3);
    }
    until('it is over', () => [ti, na].every((one) => at(one, 'ditch.phase') === ''), 12);
    run(1);
    expect(na.hud().pastime).toBeNull();
    for (const one of [ti, na]) expect(one.read('y')).toBeGreaterThan(-0.05);
    expect(na.read('friend0.soak')).toBeGreaterThan(SOAK.dry);
  });

  it('has flown over the handlebar as well if they sat behind', async () => {
    const x = 34;
    const game = await twoWindows({
      spawn: { x, y: 0, z: 4, yaw: Math.PI },
      bicycle: { x: x - 1, z: 4, yaw: Math.PI },
    });
    open.push(game);
    const { ti, na, run, step, until } = game;
    const phaseOf = (window: GameWindow): unknown => window.scene.debugInfo()['ditch.phase'];
    const bicycle = (): [number, number] => [ti.read('bicycle.x'), ti.read('bicycle.z')];
    const canMount = (): boolean => ti.hud().prompt?.action === 'mount';
    until('Tí reaches the bicycle', canMount, 10, () => ti.towards(...bicycle()));
    step({ interactPressed: true });
    const canHop = (): boolean => na.hud().prompt?.action === 'hop';
    until('Na reaches Tí', canHop, 10, {}, () => na.towards(...bicycle()));
    step({}, { interactPressed: true });
    expect(na.hud().pillion).toBe(true);
    until(
      'Tí rides into it',
      () => phaseOf(ti) === 'fling',
      6,
      () => ti.towards(x, 14, true),
    );
    until('off they go, both of them', () => phaseOf(na) !== '', 1);
    expect([ti.hud().riding, na.hud().pillion]).toEqual([false, false]);
    until('both sit in there', () => [ti, na].every((one) => phaseOf(one) === 'sit'), 3);
    // Side by side, and not in each other.
    expect(ti.distanceTo(na.read('x'), na.read('z'))).toBeGreaterThan(0.5);
    until('both are out again', () => [ti, na].every((one) => phaseOf(one) === ''), 16);
    run(0.5);
    for (const one of [ti, na]) expect(one.read('y')).toBeGreaterThan(-0.05);
    // The bicycle is on dry land, and can be ridden again.
    until('it can be ridden again', canMount, 10, () => ti.towards(...bicycle()));
    step({ interactPressed: true });
    expect(ti.hud().riding).toBe(true);
  });
});
