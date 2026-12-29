// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/data/missions';
import { CAKE_STEPS, FIREWORK_HOURS, TET_CONFIG, TET_WAKE } from '../../src/data/tet';
import { TET_PLACES as places } from '../../src/game/world/neighborhood/buildTet';
import { playAlone, type Alone } from './playAlone';

const DT = 1 / 60;
const PRESS = { interactPressed: true };

function atTet(spawn: { x: number; z: number; yaw?: number }, time?: number): Alone {
  const game = playAlone(spawn);
  game.scene.setTet({ on: true, year: 2027 });
  if (time !== undefined) game.progress.clock.restore({ day: 1, time });
  game.run(0.3);
  return game;
}
/** Beside somebody old who has come to the market for vegetables. */
const BY_THE_AISLE = { x: 64.2, z: -7.3, yaw: Math.PI / 2 };

describe('chúc Tết', () => {
  it('is worth a red envelope from an old person, once a day', () => {
    const game = atTet(BY_THE_AISLE);
    const { hud, run, read, until, ask, progress } = game;
    expect(hud().prompt?.action).toBe('wish');
    const elders = read('tet.elders');
    expect(elders).toBeGreaterThan(20);
    run(DT, PRESS);
    expect(ask('pastime')).toBe('wish');
    expect(hud().pastime?.line).toBe('bow');
    expect(progress.purse.money).toBe(0);
    until('there is something red', () => progress.purse.money > 0, 8);
    const { notes } = TET_CONFIG.wish;
    expect(notes).toContain(progress.purse.money);
    expect(progress.hasLesson('wish-new-year')).toBe(true);
    expect(hud().pastime?.line).toMatch(/^told-[1-6]$/);
    expect(read('tet.elders')).toBe(elders - 1);
    // Nobody is wished well by the same child twice on one day.
    until('they are done', () => ask('pastime') === '', 8);
    expect(progress.purse.hasWished(1, 162)).toBe(true);
    progress.clock.restore({ day: 2, time: 100 });
    run(0.2);
    expect(progress.purse.hasWished(2, 162)).toBe(false);
    expect(hud().prompt?.action).toBe('wish');
    expect(read('tet.elders')).toBe(elders);
  });

  it('is not asked for out of season', () => {
    const game = playAlone(BY_THE_AISLE);
    game.run(0.3);
    expect(game.read('tet.elders')).toBe(0);
    expect(game.hud().prompt?.action).not.toBe('wish');
    game.scene.setTet({ on: true, year: 2027 });
    game.run(0.2);
    expect(game.hud().prompt?.action).toBe('wish');
    game.scene.setTet({ on: false, year: 2027 });
    game.run(0.2);
    expect(game.hud().prompt?.action).not.toBe('wish');
  });

  it('can be broken off before the envelope comes', () => {
    const { run, ask, progress } = atTet(BY_THE_AISLE);
    run(DT, PRESS);
    run(0.8);
    run(0.4, { moveY: -1 });
    run(1);
    expect(ask('pastime')).toBe('');
    expect(progress.purse.money).toBe(0);
  });
});

describe('gói bánh chưng', () => {
  const [seat] = places.seats;
  if (!seat) throw new Error('No seat');

  it('takes everything that belongs into it, one after the other, and a pot', () => {
    const { run, hud, read, until, ask, progress } = atTet({ x: seat.x, z: seat.z - 0.6 });
    expect(hud().prompt?.action).toBe('sitAtMat');
    run(DT, PRESS);
    until('they sit', () => hud().prompt?.action === 'wrapCake', 3);
    CAKE_STEPS.forEach((step, index) => {
      expect(hud().pastime?.line).toBe(step);
      run(DT, PRESS);
      expect(read('tet.cake')).toBe(index + 1);
      // Pressing on does not make it go faster.
      run(DT, PRESS);
      expect(read('tet.cake')).toBe(index + 1);
      run(TET_CONFIG.cake.step + 0.05);
    });
    expect(progress.hasLesson('wrap-cake')).toBe(false);
    until('it is in the pot', () => read('tet.cakes') === 1, 3);
    expect(progress.hasLesson('wrap-cake')).toBe(true);
    expect(hud().pastime?.line).toBe('made');
    // And the next one.
    run(0.2);
    expect(hud().prompt?.action).toBe('wrapCake');
    run(1, { moveY: 1 });
    expect(hud().prompt?.action).not.toBe('wrapCake');
    until('nothing more is said of it', () => ask('pastime') === '', 6);
  });
});

describe('the view at the mat', () => {
  it('shows the cake between both hands from beside them, and then the pot', () => {
    for (const { x, z, yaw } of places.seats) {
      // From just behind the edge at which one sits.
      const [bx, bz] = [x + Math.sin(yaw) * 0.6, z + Math.cos(yaw) * 0.6];
      const { run, hud, read, until } = atTet({ x: bx, z: bz });
      const { fold } = { fold: CAKE_STEPS.length };
      expect(hud().prompt?.action).toBe('sitAtMat');
      run(DT, PRESS);
      until('they sit', () => hud().prompt?.action === 'wrapCake', 3);
      run(3);
      // Square to the way they face, or nearly: neither their back nor the others' are before it.
      expect(Math.abs(Math.cos(read('cameraYaw') - yaw))).toBeLessThan(0.2);
      expect(read('cameraPitch')).toBeGreaterThan(0.5);
      for (let laid = 0; laid < fold; laid += 1) {
        run(DT, PRESS);
        run(TET_CONFIG.cake.step + 0.05);
      }
      until('it is in the pot', () => read('tet.cakes') === 1, 3);
      const to = Math.atan2(-(places.pot.x - x), -(places.pot.z - z));
      expect(Math.cos(read('cameraYaw') - to)).toBeGreaterThan(0.8);
      expect(read('cameraPitch')).toBeLessThan(0.5);
      expect(hud().pastime?.count).toBe(CAKE_STEPS.length);
    }
  });
});

describe('múa lân', () => {
  /** The lion stands where it dances for the first time. */
  const TIME = 40;
  const beside = { x: places.parade.stops[0] ?? 0, z: places.parade.z + 3.2 };

  it('takes an envelope, bows for it, and wants a small note', () => {
    const { run, hud, until, progress, sounds } = atTet(beside, TIME);
    until('it dances here', () => hud().prompt?.action === 'treatLion', 40);
    run(1);
    expect(sounds.some(({ cue }) => cue === 'lion-drum')).toBe(true);
    run(DT, PRESS);
    expect(hud().pastime?.line).toBe('broke');
    progress.purse.earn('fish', 10_000);
    run(DT, PRESS);
    expect(hud().pastime?.line).toBe('hold');
    expect(progress.purse.money).toBe(10_000);
    run(TET_CONFIG.lion.snap + 0.1);
    expect(progress.purse.money).toBe(10_000 - TET_CONFIG.lion.price);
    expect(hud().pastime?.line).toBe('bows');
    expect(progress.hasLesson('treat-lion')).toBe(true);
    until('it dances on', () => hud().pastime?.line === 'thanks', 8);
  });
});

describe('the days of Tết', () => {
  it('leave nobody behind whom one could bump into', () => {
    const [seller] = places.sellers;
    if (!seller) throw new Error('nobody sells flowers');
    // From behind the flowers, where there is room.
    const [x, z] = [seller.x + Math.sin(seller.yaw) * 1.6, seller.z + Math.cos(seller.yaw) * 1.6];
    const nearest = (on: boolean): number => {
      const game = atTet({ x, z });
      if (!on) game.scene.setTet({ on, year: 2027 });
      let least = Infinity;
      for (let time = 0; time < 2; time += 0.05) {
        game.run(0.05, game.towards(seller.x, seller.z));
        least = Math.min(least, Math.hypot(game.read('x') - seller.x, game.read('z') - seller.z));
      }
      return least;
    };
    expect(nearest(true)).toBeGreaterThan(0.4);
    expect(nearest(false)).toBeLessThan(0.2);
  });

  it('have a mission of their own, which is not told of at any other time', () => {
    const game = playAlone({ x: 0, z: 0 });
    const seasonal = MISSIONS.filter((mission) => 'season' in mission).map(({ id }) => id);
    expect(seasonal).toEqual(['new-year']);
    const listed = (): boolean =>
      game.progress.getSnapshot().missions.some(({ id }) => id === 'new-year');
    expect(listed()).toBe(false);
    game.scene.setTet({ on: true, year: 2027 });
    expect(listed()).toBe(true);
    game.scene.setTet({ on: false, year: 2027 });
    expect(listed()).toBe(false);
  });

  it('keep the village up until the last firework is out', () => {
    const { run, read, progress, sounds } = atTet({ x: 0, z: 4 }, 764);
    const about = (): number => read('folk.count') - read('folk.home') - read('folk.homeward');
    run(4);
    const waiting = about();
    expect(waiting).toBeGreaterThan(100);
    progress.clock.restore({ day: 1, time: FIREWORK_HOURS[0] });
    run(4);
    expect(sounds.some(({ cue }) => cue === 'firework')).toBe(true);
    progress.clock.restore({ day: 1, time: TET_WAKE[1] + 1 });
    run(2);
    expect(about()).toBeLessThan(waiting / 2);
  });
});
