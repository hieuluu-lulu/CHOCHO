// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { FIRST_KID, HIDE_RULES } from '../../shared/hideAndSeek';
import { HIDE_CONFIG as CONFIG } from '../../src/data/hiding';
import { MARKET_HIDING as place } from '../../src/game/world/neighborhood/marketHiding';
import type { AreaScene } from '../../src/scenes/AreaScene';
import { playAlone, type Alone } from './playAlone';

const DT = 1 / 60;
const PRESS = { interactPressed: true };

/** The hamlet with the player right beside the children at the arch of the market. */
const atTheMarket = (): Alone => playAlone({ x: place.meeting.x + 0.2, z: place.meeting.z + 0.3 });

const figure = (scene: AreaScene, name: string): boolean =>
  scene.scene.getObjectByName(name)?.visible ?? false;

describe('trốn tìm with the children of the village', () => {
  it('has the player count first, and find the children among the people', () => {
    const game = atTheMarket();
    const { run, hud, ask, until, sounds, progress, scene } = game;
    run(0.5);
    expect(hud().prompt?.action).toBe('callHide');
    expect(hud().game).toBeNull();
    run(DT, PRESS);
    expect(hud().game).toMatchObject({ phase: 'gather', blind: null });
    until('the count', () => hud().game?.phase === 'count', 2);
    expect(hud().game?.blind).toBe(5);
    expect(hud().game?.roster).toHaveLength(5);
    expect(hud().pastime).toMatchObject({ id: 'hide', line: 'counting', total: null });
    run(HIDE_RULES.count.kids - 1);
    // With their face to the pillar, and nothing but numbers before their eyes.
    expect(
      Math.hypot(game.read('x') - place.counting.x, game.read('z') - place.counting.z),
    ).toBeLessThan(0.05);
    expect(hud().game?.blind).toBeGreaterThan(80);
    until('eyes open', () => hud().game?.phase === 'seek', 3);
    expect(hud().game?.blind).toBeNull();
    expect(ask('hide.kids')).toBe('hidden hidden hidden hidden');
    expect(sounds.some(({ cue }) => cue === 'whistle')).toBe(true);
    expect(hud().pastime).toMatchObject({ line: 'seek', count: 0, total: 4 });

    // Whoever knows where they are goes round and points at one after the other.
    const pace = HIDE_RULES.seek.person;
    for (let found = 0; found < 4; found += 1) {
      const spots = String(ask('hide.spots')).split(' ');
      const moods = String(ask('hide.kids')).split(' ');
      const next = moods.indexOf('hidden');
      const [x = 0, z = 0] = (spots[next] ?? '').split(',').map(Number);
      // As if they had walked there.
      const spot = { x: x + 0.1, z: z + (z < -9.9 ? 1.25 : -1.25) };
      walk(game, spot, pace);
      const foundSoFar = (): number =>
        hud().game?.phase === 'gather'
          ? 4
          : (hud().game?.roster ?? []).filter(({ role }) => role === 'found').length;
      // Not every one they point at is one of them: then they go a little closer.
      for (let tries = 0; tries < 12 && foundSoFar() <= found; tries += 1) {
        run(0.12, game.towards(x, z));
        run(DT, PRESS);
        run(CONFIG.point.rest);
      }
      expect(foundSoFar(), JSON.stringify(spot)).toBe(found + 1);
    }
    until('the round is over', () => hud().game?.phase === 'gather', 3);
    expect(hud().pastime?.line).toMatch(/allFound|spotted/);
    expect(hud().game?.roster.find(({ me }) => me)?.points).toBe(8);
    expect(progress.hasLesson('hide-and-seek')).toBe(true);
    expect(figure(scene, 'hide-stage')).toBe(true);
  }, 120_000);

  it('lets the player hide next, disguised, while one of the children looks for them', () => {
    const game = atTheMarket();
    const { run, hud, ask, until, read } = game;
    expect(FIRST_KID).toBeGreaterThan(4);
    expect(CONFIG.hurry).toBeGreaterThan(CONFIG.stroll);
    run(0.4);
    run(DT, PRESS);
    until('the first round', () => hud().game?.phase === 'seek', 14);
    // Nobody is looked for: the time runs out, and it is somebody else's turn.
    until('the first round is over', () => hud().game?.phase === 'gather', 140);
    expect(hud().pastime?.line).toBe('timeUp');
    run(DT, PRESS);
    until('the second round', () => hud().game?.phase === 'count', 2);
    expect(hud().pastime?.line).toBe('dressUp');
    expect(hud().prompt?.action).toBe('disguise');
    run(DT, PRESS);
    expect(read('hide.guise')).toBeGreaterThan(0);
    expect(hud().pastime?.other).toBe('nextGuise');
    const first = read('hide.guise');
    run(DT, { throwPressed: true });
    expect(read('hide.guise')).not.toBe(first);
    // Nobody runs at a market.
    run(CONFIG.grace + 0.8, { moveY: 1, sprint: true });
    expect(read('hide.guise')).toBe(0);
    expect(hud().pastime?.line).toBe('seenThrough');
    run(CONFIG.undone + 0.2);
    run(DT, PRESS);
    expect(read('hide.guise')).toBeGreaterThan(0);
    run(0.5, { moveY: 1 });
    expect(read('speed')).toBeLessThanOrEqual(CONFIG.stroll + 0.05);
    until('the child looks', () => hud().game?.phase === 'seek', HIDE_RULES.count.people + 1);
    expect(String(ask('hide.kids'))).toMatch(/running|looking/);
    until('the round is over', () => hud().game?.phase === 'gather', 100);
    expect(hud().game?.roster).toHaveLength(5);
    expect(read('hide.guise')).toBe(0);
  }, 120_000);
});

/** Goes to a spot round whatever stands in between, by the ways of the children. */
function walk(game: Alone, spot: { x: number; z: number }, limit: number): void {
  const aisle = -9.9;
  const { read, until, towards } = game;
  const near = (x: number, z: number, reach: number) => (): boolean =>
    Math.hypot(read('x') - x, read('z') - z) < reach;
  const go = (x: number, z: number, reach = 0.5): void => {
    for (let time = 0; time < limit && !near(x, z, reach)(); time += 0.1)
      game.run(0.1, towards(x, z));
    until(`to ${String(x)}, ${String(z)}`, near(x, z, reach), 1);
  };
  if (Math.abs(read('z') - aisle) > 1) {
    go(65, read('z') > aisle ? -4.6 : -12.6);
    go(65, aisle);
  }
  go(spot.x, aisle);
  go(spot.x, spot.z, 0.35);
}
