// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { BOAT_SEATS, isRower, RACE_RULES, type RaceState } from '../../shared/boatRace';
import { RACE_CONFIG as CONFIG } from '../../src/data/race';
import { beatShare, effortAt, strokeAt, surgeAt } from '../../src/game/pastimes/race/raceBeat';
import { RACE_GROUND as place } from '../../src/game/world/neighborhood/raceGround';
import { playAlone, type Alone } from './playAlone';

vi.setConfig({ testTimeout: 180_000 });

const DT = 1 / 60;
const PRESS = { interactPressed: true };
const OTHER = { throwPressed: true };
/** Everybody of the village who has to do with the boats: at the paddles, the drum and the oar. */
const VILLAGERS = (BOAT_SEATS + 2) * 2;
const byTheRiver = (): Alone => playAlone({ ...place.meeting, yaw: Math.PI / 2 });

/** Asks for a race, gets in, and waits for the drum. */
function begin(game: Alone): void {
  const { run, hud, until, ask } = game;
  run(0.4);
  expect(hud().prompt?.action).toBe('callRace');
  run(DT, PRESS);
  until('up to the line', () => ask('race.told') === 'ready', RACE_RULES.board + 1);
  until('the drum', () => ask('race.told') === 'race', RACE_RULES.ready + 1);
}

/** Has a storm come up, as soon as nothing else is going on. */
function thunder({ scene, run }: Alone): void {
  for (let time = 0; time < 30; time += 0.5) {
    if (scene.bring('shower')) return;
    run(0.5);
  }
  throw new Error('There was never room for a storm');
}

/** Rows at this share of every beat until something is so. */
function rowAt(game: Alone, share: number, so: () => boolean): void {
  const { run, read } = game;
  let rowed = -1;
  for (let time = 0; time < 100; time += DT) {
    if (so()) return;
    const now = read('race.share') >= share && rowed !== read('race.beat');
    if (now) rowed = read('race.beat');
    run(DT, now ? PRESS : {});
  }
  throw new Error('It never came to that');
}

describe('the beat of the race', () => {
  const state: RaceState = {
    ...{ phase: 'race', left: 0, round: 1, players: [], won: null, beat: 0 },
    ...{ gone: [0, 0], before: [0, 0], together: [false, false] },
  };

  it('is worth the most right with the drum, however fast it goes', () => {
    for (const beat of [0, 30, 50]) {
      expect(effortAt({ ...state, beat }, CONFIG.call)).toBe(100);
      expect(effortAt({ ...state, beat }, 0)).toBeLessThan(RACE_RULES.right);
      expect(beatShare({ ...state, beat }, 0)).toBe(1);
    }
    // As many seconds beside it are worth the same in a slow beat and in a fast one.
    const beside = (beat: number, length: number): number =>
      effortAt({ ...state, beat }, CONFIG.call - 0.1 / length);
    expect(beside(0, 1.2)).toBe(beside(50, 0.9));
  });

  it('drives a boat on without ever taking it back', () => {
    expect(surgeAt(0)).toBeCloseTo(0);
    expect(surgeAt(1)).toBeCloseTo(1);
    for (let share = 0; share < 1; share += 0.01)
      expect(surgeAt(share + 0.01)).toBeGreaterThan(surgeAt(share));
    for (let share = 0; share < 1; share += 0.05) {
      expect(strokeAt(share)).toBeGreaterThanOrEqual(0);
      expect(strokeAt(share)).toBeLessThanOrEqual(1);
    }
  });
});

describe('đua ghe with the village', () => {
  it('has a seat for the player, and somebody of the village in every other one', () => {
    const game = byTheRiver();
    const { run, ask, read, hud, until } = game;
    run(0.4);
    expect(ask('race.aboard')).toBe(VILLAGERS);
    run(DT, PRESS);
    expect(hud().game).toMatchObject({ game: 'race', phase: 'gather', rope: null, race: null });
    expect(hud().pastime?.other).toBe('leaveRace');
    until('in the boat', () => ask('race.doing') !== '', RACE_RULES.board + RACE_RULES.ready);
    // Whoever has their seat otherwise has got out of the boat.
    expect(ask('race.aboard')).toBe(VILLAGERS - 1);
    expect(ask('race.port')).toBe('right');
    expect(read('y')).toBeLessThan(0.6);
    // From here on nobody walks off: not on the river.
    until('the drum', () => ask('race.told') === 'race', RACE_RULES.ready + 1);
    const x = read('x');
    run(0.5, { moveX: 1, moveY: 1, jumpPressed: true });
    expect(read('x')).toBeCloseTo(x, 1);
    expect(hud().game).toMatchObject({ phase: 'race', race: { beat: 0, side: 0 } });
  });

  it('is won by whoever rows with the drum, and home is where it began', () => {
    const game = byTheRiver();
    const { hud, ask, read, run, sounds, progress, until } = game;
    begin(game);
    const [x, z] = [read('x'), read('z')];
    rowAt(game, CONFIG.call, () => read('race.beat') >= 24);
    // Round the post by now, or nearly so.
    expect(Math.abs(read('z') - z)).toBeGreaterThan(80);
    rowAt(game, CONFIG.call, () => ask('race.told') === 'gather');
    expect(hud().pastime?.line).toBe('won');
    expect(ask('race.doing')).toBe('cheers');
    expect(hud().game?.roster.find(({ me }) => me)?.points).toBe(RACE_RULES.points);
    expect(progress.hasLesson('boat-race')).toBe(true);
    const cues = sounds.map(({ cue }) => cue);
    expect(cues.filter((cue) => cue === 'drum').length).toBeGreaterThan(20);
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeLessThan(12);
    until('they greet each other', () => ask('race.doing') === 'greets', CONFIG.joy + 1);
    // Back at the pier one may get out, and is on one's own feet again.
    until('at the pier', () => hud().pastime?.other === 'leaveRace', 25);
    run(DT, OTHER);
    until('out of the boat', () => ask('race.port') === '' && hud().game === null, 4);
    const from = read('x');
    run(1, game.towards(place.meeting.x, place.pier.z));
    expect(read('x')).toBeGreaterThan(from + 0.5);
  });

  it('is lost by whoever never keeps the beat', () => {
    const game = byTheRiver();
    const { hud, ask } = game;
    begin(game);
    rowAt(game, 0.02, () => ask('race.told') === 'gather');
    expect(hud().pastime?.line).toBe('lost');
    expect(ask('race.doing')).toBe('slumps');
  });

  it('is rowed to its end in a storm, and then everybody runs for a roof', () => {
    const game = byTheRiver();
    const { ask, read, until, hud } = game;
    begin(game);
    thunder(game);
    rowAt(game, CONFIG.call, () => ask('storm.drives') === true);
    expect(ask('race.told')).toBe('race');
    rowAt(game, CONFIG.call, () => ask('race.told') !== 'race');
    // They hear how it went, and then the boats hurry everybody back to the pier.
    expect(hud().pastime?.line).toBe('won');
    until('ashore', () => read('race.aboard') === 0 && ask('race.port') === '', 45);
    expect(ask('storm.drives')).toBe(true);
    expect(hud().game).toBeNull();
  });

  it('does not begin once clouds have come up: whoever asks is told why', () => {
    const game = byTheRiver();
    const { ask, until, hud, run } = game;
    run(0.4);
    thunder(game);
    run(0.2);
    run(DT, PRESS);
    expect(hud().game).toBeNull();
    expect(ask('storm.drives')).toBe(false);
    until('it storms', () => ask('storm.drives') === true, 15);
    for (let time = 0; time < 20; time += 0.5) {
      run(0.5, PRESS);
      expect(ask('race.told')).not.toBe('race');
    }
    game.scene.respawnPlayer();
    run(0.5);
    expect(ask('storm.drives')).toBe(true);
    expect(hud().prompt?.action).not.toBe('callRace');
    expect(hud().pastime).toMatchObject({ id: 'race', line: 'storm' });
  });

  it('is rowed to its end at dusk, and then everybody goes home', () => {
    const game = byTheRiver();
    const { progress, ask, read, until, hud, run } = game;
    progress.clock.restore({ day: 1, time: 612 });
    begin(game);
    rowAt(game, CONFIG.call, () => ask('race.told') !== 'race');
    expect(progress.hasLesson('boat-race')).toBe(true);
    until('ashore', () => read('race.aboard') === 0, 45);
    until('home', () => read('race.gone-home') === VILLAGERS, 90);
    expect(hud().game).toBeNull();
    // Nobody is there any more to race with.
    game.scene.respawnPlayer();
    run(0.5);
    expect(hud().prompt?.action).not.toBe('callRace');
  });
});

it('gives nobody of the village the number of a player', () => {
  expect(isRower(63)).toBe(false);
});
