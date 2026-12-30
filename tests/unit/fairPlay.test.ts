// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { KEPT_COUNT } from '../../shared/village';
import { angleOf } from '../../src/data/day';
import { FAIR_HOURS } from '../../src/data/fair';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { AreaScene } from '../../src/scenes/AreaScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';
import { reportWith } from './fakeRoom';
import { playAlone } from './playAlone';
import { DT, together } from './roomPlay';

vi.setConfig({ testTimeout: 180_000 });

/** Out in the fields, where nobody of the fair is to be seen. */
const AWAY = { x: 60, z: 40 };

describe('the evening of a fair, as it is played', () => {
  it('has people at the ground, and nobody asleep, and is an ordinary night a day later', () => {
    const { progress, run, ask, read, scene } = playAlone(AWAY);
    // Nobody of it is made up before there is one.
    run(0.2);
    expect(ask('fair.here')).toBeUndefined();
    progress.clock.restore({ day: 2, time: 800 });
    run(0.5);
    expect(ask('fair.tonight')).toBe(true);
    expect(read('fair.here')).toBeGreaterThan(6);
    expect(String(ask('story.fair'))).toBe('ti,na');
    expect(ask('story.asleep')).toBe('');
    for (const time of [300, 800]) {
      progress.clock.restore({ day: 3, time });
      run(0.5);
    }
    expect(ask('fair.tonight')).toBe(false);
    expect(read('fair.here') + read('fair.way')).toBe(0);
    expect(String(ask('story.asleep'))).toContain('ti');
    scene.dispose();
  });

  it('goes on if an evening of the story begins in the middle of it, and by a clock of its own', () => {
    const { progress, run, ask, read, scene } = playAlone(AWAY);
    progress.clock.restore({ day: 2, time: 700 });
    run(0.5);
    progress.mark('last-page-missing');
    const [before, hour] = [read('fair.time'), read('day.time')];
    run(4);
    expect(ask('fair.tonight')).toBe(true);
    expect(read('fair.time') - before).toBeCloseTo(4, 0);
    expect(read('day.time') - hour).toBeLessThan(1);
    scene.dispose();
  });

  it('has a clear sky: whoever leaps into it out of a storm finds that over', () => {
    const { scene, progress, run, read, until } = playAlone(AWAY);
    progress.clock.restore({ day: 2, time: 300 });
    until('a storm', () => scene.bring('shower'));
    run(3);
    expect(read('storm.gloom')).toBeGreaterThan(0);
    progress.clock.restore({ day: 2, time: 700 });
    run(1);
    expect(scene.debugInfo()['chance.on']).toBe('');
    // And none comes up any more, whoever wants one.
    expect(scene.bring('shower')).toBe(false);
    scene.dispose();
  });
});

describe('a fair that somebody has asked for', () => {
  function asked(time: number, day: number) {
    const progress = new ProgressSystem();
    progress.clock.restore({ day, time });
    const area = createNeighborhood(createFakeAssets());
    const scene = new AreaScene(area, { progress, fair: true });
    const run = (seconds: number): void => {
      for (let step = 0; step < Math.round(seconds / DT); step += 1)
        scene.update(DT, actionsWith({}));
    };
    return { scene, clock: progress.clock, run };
  }

  it('begins once they play, tonight, whatever day it is, and only once', () => {
    const { scene, clock, run } = asked(100, 1);
    scene.present('title');
    run(0.2);
    expect(clock.time).toBeLessThan(101);
    scene.present('play');
    expect(clock.day).toBe(1);
    expect(clock.time).toBeGreaterThan(FAIR_HOURS.settled);
    expect(clock.time).toBeLessThan(FAIR_HOURS.comes[0]);
    run(0.2);
    expect(scene.debugInfo()['fair.tonight']).toBe(true);
    clock.restore({ day: 2, time: 100 });
    scene.present('title');
    scene.present('play');
    expect(clock.time).toBe(100);
    scene.dispose();
  });

  it('is that of the next evening for whoever comes when it is over: the day never goes back', () => {
    const { scene, clock } = asked(1000, 4);
    scene.present('title');
    scene.present('play');
    expect(clock.day).toBe(5);
    expect(clock.time).toBeLessThan(FAIR_HOURS.comes[0]);
    scene.dispose();
  });

  it('is not brought to a room, where the day is that of all', () => {
    const { scene, progress, run } = together(0, undefined, { fair: true });
    progress.clock.restore({ day: 1, time: 100 });
    scene.present('title');
    scene.present('play');
    run(0.2);
    expect(progress.clock.time).toBeLessThan(101);
    expect(scene.debugInfo()['fair.tonight']).toBe(false);
    scene.dispose();
  });
});

describe('the fair among friends', () => {
  /** A guest on an odd day of their own, with a host who keeps the day for both. */
  function visiting(open = false) {
    const game = together(1);
    game.room.open = open;
    game.room.keepers = Array.from({ length: KEPT_COUNT }, () => 0);
    if (open) game.room.clock = 700;
    game.progress.clock.restore({ day: 3, time: 300 });
    const host = game.invite(0, 'Tí');
    host.track.push(reportWith({ time: 1, x: 200, z: 0, clock: angleOf(700), fair: 1 }));
    game.run(0.5);
    const ask = (name: string): unknown => game.scene.debugInfo()[name];
    return { ...game, host, ask };
  }

  it('is held for a guest whose own day has none, and goes on when the host leaves', () => {
    const { ask, room, run, progress, told, scene } = visiting();
    expect(progress.clock.day).toBe(3);
    expect(ask('day.time')).toBeCloseTo(700, -1);
    expect(ask('fair.tonight')).toBe(true);
    expect(Number(ask('fair.here'))).toBeGreaterThan(6);
    // Whoever comes to them now hears it from their window.
    room.friends = [];
    room.keepers = Array.from({ length: KEPT_COUNT }, () => 1);
    run(1);
    expect(ask('fair.tonight')).toBe(true);
    expect(told.at(-1)?.motion.fair).toBe(1);
    scene.dispose();
  });

  it('is held for all in xóm chung as well', () => {
    const { ask, scene } = visiting(true);
    expect(ask('fair.tonight')).toBe(true);
    scene.dispose();
  });
});
