// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { RAID_RULES } from '../../shared/gardenRaid';
import { RAID_CONFIG as CONFIG } from '../../src/data/raid';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import type { Spot } from '../../src/game/navigation/Spot';
import { GARDEN_RAID as place } from '../../src/game/world/countryside/gardenRaid';
import { playAlone, type Alone } from './playAlone';

const DT = 1 / 60;
const PRESS = { interactPressed: true };

/** The hamlet with the player at the corner of the garden, beside the children. */
const atTheGarden = (): Alone => playAlone(place.meeting);

/** On tiptoe, or as fast as they can, to within `reach` of a spot. */
function goTo(game: Alone, to: Spot, reach: number, sprint = false): boolean {
  const { read, run, towards } = game;
  for (let time = 0; time < 40; time += 0.1) {
    if (Math.hypot(read('x') - to.x, read('z') - to.z) < reach) return true;
    if (game.ask('raid.role') === 'sorry') return false;
    run(0.1, { ...towards(to.x, to.z), sprint });
  }
  throw new Error(`Never got to ${JSON.stringify(to)}`);
}

const begin = (game: Alone): void => {
  game.run(0.4);
  expect(game.hud().prompt?.action).toBe('callRaid');
  game.run(DT, PRESS);
  game.until('bà Tám nods off', () => game.hud().game?.phase === 'doze', 2);
};

describe('hái trộm rau with the children of the village', () => {
  it('has the player tiptoe in, pick, and carry it out to the basket', () => {
    const game = atTheGarden();
    const { run, hud, ask, read, until, sounds, progress } = game;
    begin(game);
    expect(hud().game).toMatchObject({ game: 'raid', blind: null });
    expect(hud().game?.roster).toHaveLength(5);
    expect(hud().pastime?.line).toBe('dozing');
    until('in they go', () => hud().game?.phase === 'raid', RAID_RULES.doze + 1);
    expect(ask('raid.granny')).toBe('dozing');
    expect(sounds.some(({ cue }) => cue === 'whistle')).toBe(true);

    // The nearest bed; she sleeps for a few seconds more.
    const [first] = [...place.ripe].sort((one, two) => two.stand.z - one.stand.z);
    if (!first) throw new Error('Nothing is ripe');
    expect(goTo(game, { x: -33.2, z: 0.6 }, 0.6, true)).toBe(true);
    goTo(game, first.stand, 0.7);
    run(0.2, game.towards(first.x, first.z));
    // Nobody hears somebody who walks like that.
    expect(read('speed')).toBeLessThanOrEqual(CONFIG.creep + 0.05);
    expect(hud().prompt?.action).toBe('snatch');
    run(DT, PRESS);
    expect(read('raid.load')).toBe(1);
    expect(sounds.some(({ cue }) => cue === 'pluck')).toBe(true);
    run(RAID_RULES.pick + 0.1);
    expect(goTo(game, { x: -33.2, z: 0.6 }, 0.6, true)).toBe(true);
    // Whoever has their arms full is slower than they would be without it.
    expect(read('speed')).toBeLessThan(PLAYER_CONFIG.sprintSpeed - 0.5);
    goTo(game, place.basket, CONFIG.basket - 0.2, true);
    until('it lies in the basket', () => read('raid.load') === 0, 2);
    expect(read('raid.basket')).toBeGreaterThan(0);
    expect(hud().pastime?.line).toBe('dropped');
    expect(hud().game?.roster.find(({ me }) => me)?.points).toBe(1);

    // The children go on without the player, until the time is up or the basket is full.
    until('it is over', () => hud().game?.phase === 'gather', RAID_RULES.raid + 5);
    expect(hud().pastime?.line).toMatch(/timeUp|full/);
    expect(progress.hasLesson('raid-garden')).toBe(true);
    expect(hud().prompt?.action).toBe('againRaid');
    run(DT, { throwPressed: true });
    expect(hud().game).toBeNull();
  }, 120_000);

  it('has bà Tám run after whoever makes a noise, and tell them off, and no more than that', () => {
    const game = atTheGarden();
    const { run, hud, ask, until, sounds, read } = game;
    begin(game);
    until('in they go', () => hud().game?.phase === 'raid', RAID_RULES.doze + 1);
    goTo(game, { x: -33.2, z: 1 }, 0.6, true);
    // Up and down right before her bed, as loud as they can.
    const [north, south] = [
      { x: -33, z: -15 },
      { x: -33, z: -12 },
    ];
    let to = north;
    const loud = (): void => {
      if (Math.hypot(read('x') - to.x, read('z') - to.z) < 0.7) to = to === north ? south : north;
      run(0.1, { ...game.towards(to.x, to.z), sprint: true });
    };
    const woken = (): boolean => !/dozing|waking/.test(String(ask('raid.granny')));
    for (let time = 0; time < 30 && !woken(); time += 0.1) loud();
    expect(woken()).toBe(true);
    const chased = (): boolean => hud().pastime?.line === 'chased';
    for (let time = 0; time < 20 && !chased(); time += 0.1) loud();
    expect(chased()).toBe(true);
    expect(sounds.some(({ cue }) => cue === 'alert')).toBe(true);
    // Whoever stays where they are is caught.
    until('she has them', () => ask('raid.role') === 'sorry', 12);
    expect(ask('raid.granny')).toBe('scolding');
    expect(hud().pastime?.line).toBe('sorry');
    expect(read('raid.load')).toBe(0);
    const [x, z] = [read('x'), read('z')];
    run(1, { moveY: 1, sprint: true });
    // Khoanh tay: nobody runs away from that.
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeLessThan(0.05);
    run(CONFIG.sorry);
    expect(hud().pastime?.line).toBe('backToBasket');
    for (let time = 0; time < 14 && ask('raid.role') === 'sorry'; time += 0.1) {
      const out = read('z') < 1 ? { x: -33.2, z: 1.6 } : place.basket;
      run(0.1, { ...game.towards(out.x, out.z), sprint: true });
    }
    expect(ask('raid.role')).toBe('picks');
  }, 120_000);

  it('is over for whoever walks away from it', () => {
    const game = atTheGarden();
    const { hud, until, run } = game;
    begin(game);
    until('in they go', () => hud().game?.phase === 'raid', RAID_RULES.doze + 1);
    for (let time = 0; time < 26 && hud().game !== null; time += 0.1)
      run(0.1, { ...game.towards(-5, 4.4), sprint: true });
    expect(hud().game).toBeNull();
    expect(game.ask('raid.kids')).toMatch(/joy|idle|running/);
  }, 60_000);
});
