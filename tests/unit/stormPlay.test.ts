// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { KEPT_COUNT } from '../../shared/village';
import { NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import { reportWith } from './fakeRoom';
import { playAlone, type Alone } from './playAlone';
import { together } from './roomPlay';

vi.setConfig({ testTimeout: 180_000 });

/** Has a storm come up, as soon as nothing else is going on. */
function thunder({ scene, run }: Pick<Alone, 'scene' | 'run'>): void {
  for (let time = 0; time < 30; time += 0.5) {
    if (scene.bring('shower')) return;
    run(0.5);
  }
  throw new Error('There was never room for a storm');
}

/** Until it is so many seconds old. */
function untilAged(game: Alone, seconds: number): void {
  game.until(
    `a storm of ${String(seconds)} s`,
    () => game.read('storm.time') >= seconds,
    seconds + 5,
  );
}

describe('a thunderstorm over the village', () => {
  it('drives everybody under a roof before it pours, and has them all back when it is over', () => {
    // Before the communal house, where children play, people sweep, and chat on their way.
    const game = playAlone({ x: -19, z: 24 });
    const { run, ask, read, sounds, hud } = game;
    run(2);
    expect(ask('folk.exposed')).toBeGreaterThan(200);
    const pupils = String(ask('school.moods'));
    thunder(game);
    untilAged(game, 7);
    expect(hud().word?.line).toBe('storm');
    expect(read('storm.gloom')).toBeGreaterThan(0.75);
    untilAged(game, 30);
    // Whoever still runs is on the last stretch of a long way.
    expect(read('folk.exposed')).toBeLessThanOrEqual(12);
    expect(ask('storm.rain')).toBe(1);
    // Whoever plays has run as well: nobody of them still does.
    for (const team of ['tug', 'hide', 'raid', 'heist'])
      expect(String(ask(`${team}.kids`))).not.toContain('running');
    expect(new Set(String(ask('school.moods')).split(' '))).toEqual(new Set(['lesson']));
    expect(ask('board.keeper')).toBe(-2);
    const cues = new Set(sounds.map(({ cue }) => cue));
    expect(cues.has('rain')).toBe(true);
    expect([...cues].some((cue) => cue.startsWith('thunder'))).toBe(true);
    untilAged(game, 60);
    expect(ask('folk.exposed')).toBe(0);
    game.until('the end of it', () => ask('chance.on') === '', 60);
    run(45);
    expect(ask('folk.sheltering')).toBe(0);
    expect(ask('folk.exposed')).toBeGreaterThan(200);
    expect(String(ask('school.moods')).split(' ')).toHaveLength(pupils.split(' ').length);
    expect(ask('board.keeper')).toBe(1);
  });

  it('has whoever has something to tell wait with an umbrella, and the others run home', () => {
    const game = playAlone({ x: 3.3, z: -20.3 });
    const { scene, run, ask } = game;
    run(1);
    expect(ask('story.umbrellas')).toBe('');
    thunder(game);
    untilAged(game, 14);
    expect(ask('story.umbrellas')).not.toBe('');
    expect(scene.scene.getObjectByName('umbrellas')).toBeDefined();
    // And they can be talked to all the same.
    expect(ask('dialogue')).toBe('');
    run(1 / 60, { interactPressed: true });
    run(0.2);
    expect(ask('dialogue')).not.toBe('');
    // Not before the last drop has fallen.
    game.until('it clears up', () => game.read('storm.time') > 76, 80);
    expect(ask('story.umbrellas')).toBe('');
  });

  it('does not come up at night, nor lasts until then', () => {
    const game = playAlone({ x: 20, z: 5 });
    game.progress.clock.restore({ day: 1, time: 700 });
    game.run(0.5);
    expect(game.scene.bring('shower')).toBe(false);
  });
});

describe('a storm over friends who play together', () => {
  const { x, z } = NEIGHBORHOOD_SPAWN;

  it('is the same for all: whoever keeps the ferry has it, and the others follow', () => {
    // The friend came first, and keeps the ferry and the weather with it.
    const { room, run, scene, invite } = together(1);
    const friend = invite(0);
    const tell = (time: number, storm: number, stormAt: number): void => {
      friend.track.push(reportWith({ time, x: x + 4, z, grounded: 1, storm, stormAt }));
    };
    room.keepers = Array.from({ length: KEPT_COUNT }, () => 0);
    tell(1, 0, 0);
    run(0.5);
    // No storm of one's own.
    expect(scene.bring('shower')).toBe(false);
    tell(1.6, 77, 20);
    run(0.6);
    const { 'storm.time': age, 'storm.rain': rain } = scene.debugInfo();
    expect(Number(age)).toBeGreaterThan(19);
    expect(rain).toBe(1);
  });

  it('is told by whoever has it', () => {
    const { run, scene, told, invite } = together(0);
    invite(1).track.push(reportWith({ time: 1, x: x + 4, z, grounded: 1 }));
    run(0.5);
    thunder({ scene, run });
    run(3);
    const { storm = 0, stormAt = 0 } = told.at(-1)?.motion ?? {};
    expect(storm).toBeGreaterThan(0);
    expect(stormAt).toBeCloseTo(3, 0);
  });
});
