import { afterEach, describe, expect, it, vi } from 'vitest';
import { KEEPSAKE_IDS } from '../../src/data/collectibles';
import { DAY_BEGINS } from '../../src/data/day';
import { LESSON_IDS } from '../../src/data/missions';
import { SPEAKER_IDS, STORY_CONFIG } from '../../src/data/story';
import { WAKING } from '../../src/data/waking';
import { STORY_FLAGS, type StoryFlag } from '../../src/data/storyFlags';
import { FEAST_TUNE } from '../../src/game/audio/recordings';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { HOME_PLANS } from '../../src/game/world/neighborhood/homePlans';
import { NEIGHBORHOOD_HOME } from '../../src/game/world/neighborhood/home';
import { NEIGHBORHOOD_DOGS } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { AreaScene } from '../../src/scenes/AreaScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';
import { DT, playHamlet } from './hamletPlay';
import { createNeighborhoodNav } from './neighborhoodMap';
import { twoWindows, type GameWindow } from './twoWindows';

vi.setConfig({ testTimeout: 120_000 });

const open: (() => void)[] = [];
afterEach(() => {
  for (const close of open.splice(0)) close();
});

/** From the crossroads through the gate of the yard, the door and the parlour, into the bedroom. */
const WAY_HOME = [
  [0, -4.05],
  [-4.6, -4.05],
  [-7.4, -5.65],
  [-9.6, -5.65],
  [-10.9, -4.95],
  [-11.75, -4.5],
  [-13.3, -4.35],
] as const;
/** From the yard of bà Sáu through her door and round the table to the side of her bed. */
const WAY_TO_BA_SAU = [
  [8.3, -6.35],
  [9.4, -6.95],
  [11.4, -6.95],
  [11.7, -5.35],
  [11.6, -4.7],
  [11.6, -4],
] as const;
const { bed } = NEIGHBORHOOD_HOME;
/** The crowd; the families of the friends are always at home. */
const everybody = NEIGHBORHOOD_FOLK.filter(({ household }) => !household).reduce(
  (sum, { people }) => sum + people.length,
  0,
);

/** The hamlet at an hour, for whoever has come so far in the story. */
function hamletAt(time: number, last?: StoryFlag) {
  const progress = new ProgressSystem();
  for (const lesson of LESSON_IDS) progress.learn(lesson);
  for (const id of KEEPSAKE_IDS.slice(0, 3)) progress.collect(id);
  for (const id of ['shortcut-run', 'bong'] as const) progress.recordChallenge(id, 100);
  if (last)
    for (const flag of STORY_FLAGS.slice(0, STORY_FLAGS.indexOf(last) + 1)) progress.mark(flag);
  while (progress.takeNews() !== null);
  progress.clock.restore({ day: 1, time });
  const game = playHamlet(createNeighborhoodNav().nav, progress);
  open.push(() => {
    game.scene.dispose();
  });
  return { ...game, progress };
}

describe('a night in the village', () => {
  it('finds everybody in bed, who can be woken, and the dogs asleep', () => {
    const game = hamletAt(DAY_BEGINS.night + 30, 'met-friends');
    const { info, run, goTo, towards, until, hud, step, read } = game;
    run(0.2);
    expect(String(info()['story.asleep']).split(',').sort()).toEqual([...SPEAKER_IDS].sort());
    expect(info()['folk.home']).toBe(everybody);
    for (const { profile } of NEIGHBORHOOD_DOGS)
      expect(info()[`${profile.id}.asleep`], profile.id).toBe(true);

    // Her door stands open: past the table, through the next door, and to her bed.
    goTo(0, -9.95);
    goTo(4.4, -9.95);
    goTo(5.4, -6.4);
    for (const [x, z] of WAY_TO_BA_SAU) {
      const there = (): boolean => Math.hypot(x - read('x'), z - read('z')) < 0.3;
      for (let i = 0; i < 6 / DT && !there(); i += 1) step(towards(x, z, false));
      expect(there(), `${String(x)}, ${String(z)}`).toBe(true);
    }
    until('one can wake her', () => hud().prompt?.action === 'wake', 2);
    expect(hud().prompt?.target).toBe('ba-sau');
    step({ interactPressed: true });
    // She is shaken, not waved at; she sits up, and only then says something.
    expect([info().waving, info().rousing]).toEqual([false, true]);
    expect([info()['story.roused'], hud().dialogue]).toEqual(['ba-sau', null]);
    until('she sits up', () => hud().dialogue !== null, WAKING.rise + 0.3);
    expect(info()['story.roused']).toBe('ba-sau');
    expect(hud().dialogue).toMatchObject({ speaker: 'ba-sau', line: 'abed-ba-sau-1' });
    step({ skipPressed: true });
    run(STORY_CONFIG.talkPause + 0.1);
    expect(hud().dialogue).toBeNull();
  });

  it('is over for whoever goes home to bed, and Part Two begins in the morning', () => {
    const game = hamletAt(DAY_BEGINS.evening + 30, 'list-pinned');
    const { info, run, towards, until, hud, step, read, progress } = game;
    run(0.2);
    // What comes next has to wait for the morning.
    expect(progress.getSnapshot().objective).toMatchObject({ mission: 'story-photo', waits: true });
    expect(progress.hasFlag('morning-after-list')).toBe(false);
    // The dogs' waypoints end at the door: from here on straight ahead.
    const walk = (x: number, z: number): void => {
      const there = (): boolean => Math.hypot(x - read('x'), z - read('z')) < 0.35;
      for (let i = 0; i < 12 / DT && !there(); i += 1) step(towards(x, z, false));
      expect(there(), `${String(x)}, ${String(z)}`).toBe(true);
    };
    for (const [x, z] of WAY_HOME) walk(x, z);
    walk(bed.out.x, bed.out.z);
    until('the bed is within reach', () => hud().prompt?.action === 'sleep', 5);
    step({ interactPressed: true });
    until('one lies in bed', () => hud().pastime?.id === 'sleep', 5);
    // Nobody waves in bed, whichever key they lean on.
    for (let i = 0; i < 30; i += 1) {
      step({ interactPressed: i % 6 === 0 });
      expect([info().waving, info().rousing]).toEqual([false, false]);
    }
    // Everybody else goes to bed as well while the night flies by.
    let abed = '';
    until(
      'the sun comes up',
      () => {
        const now = info();
        if (now['folk.home'] === everybody) abed = String(now['story.asleep']);
        return progress.clock.day === 2 && progress.clock.part === 'morning';
      },
      40,
    );
    // Only ông Lái may still have been out on the river.
    const others = SPEAKER_IDS.filter((id) => id !== 'ong-lai');
    expect(abed.split(',')).toEqual(expect.arrayContaining(others));
    until('one is up again', () => hud().pastime === null, 10);
    expect(Math.hypot(read('x') - bed.out.x, read('z') - bed.out.z)).toBeLessThan(0.6);
    run(0.5);
    expect([info()['story.asleep'], info()['folk.home']]).toEqual(['', 0]);
    expect(progress.hasFlag('morning-after-list')).toBe(true);
    expect(progress.getSnapshot().objective).toMatchObject({
      mission: 'story-photo',
      waits: false,
    });
    // Out again by the door, on foot.
    for (const [x, z] of WAY_HOME.toReversed()) walk(x, z);
  });

  it('has the village get up at dawn for whoever stays out all night', () => {
    const { info, run, until, progress, scene } = hamletAt(DAY_BEGINS.dawn - 4, 'met-friends');
    /** Whether something is so by now, in the eyes of whoever turns round and round. */
    const looking = (what: () => boolean) => (): boolean => {
      scene.interpolate(1);
      return what();
    };
    const turning = { lookX: 0.06 };
    run(0.2);
    expect(info()['folk.home']).toBe(everybody);
    until('the cocks crow', () => progress.clock.part === 'dawn', 6);
    // The player has a look round: whoever was missing is there when they look again.
    until(
      'all have got up',
      looking(() => info()['story.asleep'] === ''),
      10,
      turning,
    );
    // In the fields nobody begins before there is light.
    const left = Number(info()['folk.home']);
    expect(left).toBeLessThan(everybody / 2);
    progress.clock.restore({ day: 2, time: 1 });
    until(
      'all are out',
      looking(() => info()['folk.home'] === 0),
      10,
      turning,
    );
  });

  it('is short on the evening of the lanterns: then nobody goes to bed', () => {
    const { info, run } = hamletAt(DAY_BEGINS.night + 30, 'lantern-taken');
    run(1);
    expect(info()).toMatchObject({ 'story.festive': true, 'story.asleep': '' });
    expect(Number(info()['folk.home'])).toBeLessThan(everybody / 2);
  });
});

describe('the feast across the river', () => {
  it.each([
    ['plays its music by day', DAY_BEGINS.noon, true],
    ['is over at night, and as quiet as the village', DAY_BEGINS.night + 30, false],
  ])('%s', (_, time, plays) => {
    const progress = new ProgressSystem();
    progress.clock.restore({ day: 1, time });
    const village = createNeighborhood(createFakeAssets());
    const { speaker } = village.pastimes;
    if (!speaker) throw new Error('No band');
    const heard = new Set<string>();
    const spawn = { x: speaker.x + 12, y: 0, z: speaker.z + 12, yaw: 0 };
    const scene = new AreaScene(
      { ...village, spawn },
      { progress, onSound: ({ cue }) => heard.add(cue) },
    );
    open.push(() => {
      scene.dispose();
    });
    for (let i = 0; i < 30; i += 1) scene.update(DT, actionsWith({}));
    expect(heard.has(FEAST_TUNE)).toBe(plays);
  });
});

describe('two friends, each in a house of their own', () => {
  it.each([
    ['', 'met-friends', false],
    // The story still holds the night then, and lets go of it only once it sees the light.
    [', also right after the ending of the story', 'box-opened', true],
  ] as const)(
    'sleep each in their own bed, and only then does the night fly by%s',
    async (_, last, now) => {
      const flags = STORY_FLAGS.slice(0, STORY_FLAGS.indexOf(last) + (now ? 0 : 1));
      const beds = HOME_PLANS.slice(0, 2).map(({ places }) => places.bed);
      // They start out in their bedrooms, a step from the bed.
      const [his, hers] = beds.map(({ floor, x, z, out }) => {
        const [toX, toZ] = [(out.x - x) * 0.4, (out.z - z) * 0.4];
        return { spawn: { x: out.x + toX, y: floor, z: out.z + toZ, yaw: out.yaw } };
      });
      const { ti, na, step, until, run, dispose } = await twoWindows(his, flags, hers);
      open.push(dispose);
      for (const { progress } of [ti, na])
        progress.clock.restore({ day: 1, time: DAY_BEGINS.night + 60 });
      run(1);
      if (now) for (const { progress } of [ti, na]) progress.mark(last);
      const lieDown = (who: GameWindow, other: GameWindow): void => {
        const act = (input: Parameters<typeof step>[0]): void => {
          if (who === ti) step(input);
          else step({}, input);
        };
        for (let i = 0; i < 1200 && who.hud().prompt?.action !== 'sleep'; i += 1) {
          const { x, z } = (beds[who === ti ? 0 : 1] ?? bed).out;
          act(who.towards(x, z));
        }
        expect(who.hud().prompt?.action).toBe('sleep');
        act({ interactPressed: true });
        expect(other.progress.clock.day).toBe(1);
      };
      expect([ti, na].map(({ scene }) => scene.debugInfo()['home.house'])).toEqual([
        'home',
        'friend-1',
      ]);
      lieDown(ti, na);
      run(8);
      // Tí lies there, and waits for Na.
      expect(ti.hud().pastime?.id).toBe('sleep');
      expect(ti.progress.clock.part).toBe('night');
      lieDown(na, ti);
      until(
        'it is morning for both',
        () => [ti, na].every(({ progress }) => progress.clock.day === 2),
        40,
      );
      until('both are up', () => [ti, na].every(({ hud }) => hud().pastime === null), 10);
      expect(Math.abs(ti.progress.clock.time - na.progress.clock.time)).toBeLessThan(2);
      for (const { progress } of [ti, na])
        expect([progress.clock.day, progress.clock.part]).toEqual([2, 'morning']);
    },
  );
});
