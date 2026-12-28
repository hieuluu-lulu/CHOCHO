// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { TUG_RULES } from '../../shared/tugOfWar';
import { TUG_CONFIG as CONFIG } from '../../src/data/tug';
import { beatShare, callAt, effortAt, ropeAt } from '../../src/game/pastimes/tug/tugBeat';
import { TUG_GROUND as place } from '../../src/game/world/neighborhood/tugGround';
import { playAlone, type Alone } from './playAlone';

const DT = 1 / 60;
const PRESS = { interactPressed: true };
const inTheYard = (): Alone => playAlone({ ...place.meeting, yaw: Math.PI });

/** Pulls at this share of each beat until the round is over. */
function pullAt(game: Alone, share: number): void {
  const { run, hud, read } = game;
  let pulled = -1;
  let since = 0;
  let beat = 0;
  for (let time = 0; time < TUG_RULES.beats * TUG_RULES.beat + 2; time += DT) {
    if (hud().game?.phase !== 'pull') return;
    if (read('tug.beat') !== beat) [beat, since] = [read('tug.beat'), 0];
    const now = since / TUG_RULES.beat >= share && pulled !== beat;
    if (now) pulled = beat;
    run(DT, now ? PRESS : {});
    since += DT;
  }
  throw new Error('It never ended');
}

const begin = (game: Alone): void => {
  const { run, hud, until, ask } = game;
  run(0.4);
  expect(hud().prompt?.action).toBe('callTug');
  run(DT, PRESS);
  until('they take up the rope', () => hud().game?.phase === 'ready', 2);
  expect(hud().game).toMatchObject({ game: 'tug', blind: null, rope: null });
  expect(hud().game?.roster).toHaveLength(6);
  until('the drum', () => hud().game?.phase === 'pull', TUG_RULES.ready + 1);
  expect(ask('tug.kids')).toBe('holding holding idle holding holding holding');
};

describe('the beat', () => {
  it('is worth the most right on ta, and little beside it', () => {
    expect(effortAt(CONFIG.call)).toBe(100);
    expect(effortAt(CONFIG.call - 0.1)).toBeGreaterThan(60);
    expect(effortAt(0.05)).toBe(CONFIG.least);
    expect([0.1, 0.4, 0.7].map(callAt)).toEqual([0, 1, 2]);
  });

  it('moves the rope at the beginning of the next one', () => {
    const state = {
      ...{ phase: 'pull' as const, left: 0, round: 1, players: [], won: null },
      ...{ beat: 2, rope: 1, before: 0.4 },
    };
    const left = (TUG_RULES.beats - 2.5) * TUG_RULES.beat;
    expect(beatShare(state, left)).toBeCloseTo(0.5);
    expect(ropeAt(state, 0)).toBeCloseTo(0.4);
    expect(ropeAt(state, 0.5)).toBeCloseTo(1);
  });
});

describe('kéo co with the children of the village', () => {
  it('lets whoever has had enough let go of the rope', () => {
    const game = inTheYard();
    const { hud, run, read } = game;
    begin(game);
    expect(hud().pastime?.other).toBe('leaveTug');
    run(DT, { throwPressed: true });
    expect(hud().game).toBeNull();
    const z = read('z');
    run(0.6, { moveY: 1 });
    expect(Math.abs(read('z') - z)).toBeGreaterThan(0.5);
  }, 30_000);

  it('is won by whoever pulls right on the beat', () => {
    const game = inTheYard();
    const { hud, read, ask, sounds, progress, run } = game;
    begin(game);
    // In their place on the western side, with the others behind them.
    expect(read('tug.side')).toBe(0);
    expect(read('x')).toBeCloseTo(place.middle.x - CONFIG.first, 1);
    pullAt(game, CONFIG.call);
    expect(hud().pastime?.line).toBe('won');
    expect(ask('tug.kids')).toBe('joy joy idle toppled toppled toppled');
    expect(hud().game?.roster.find(({ me }) => me)?.points).toBe(TUG_RULES.points);
    expect(progress.hasLesson('tug-of-war')).toBe(true);
    expect(sounds.filter(({ cue }) => cue === 'drum').length).toBeGreaterThan(2);
    // Then up again, and back to where they stood about.
    run(CONFIG.joy + 4);
    expect(ask('tug.kids')).toBe('idle idle idle idle idle idle');
    expect(hud().prompt?.action).toBe('againTug');
  }, 60_000);

  it('has whoever pulls at the wrong moment sit down on their behind', () => {
    const game = inTheYard();
    const { hud, ask, run, read } = game;
    begin(game);
    pullAt(game, 0.05);
    expect(hud().pastime?.line).toBe('lost');
    expect(ask('tug.kids')).toBe('toppled toppled idle joy joy joy');
    const [x, z] = [read('x'), read('z')];
    run(CONFIG.fall - 0.4, { moveY: 1 });
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeLessThan(0.05);
    // And up again.
    run(1.2, { moveY: 1 });
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeGreaterThan(0.5);
    run(DT, { throwPressed: true });
    expect(hud().game).toBeNull();
  }, 60_000);
});
