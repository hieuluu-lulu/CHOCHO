import { describe, expect, it, vi } from 'vitest';
import {
  CHALLENGE_IDS,
  EXPLORATION_CONFIG,
  KEEPSAKE_IDS,
  PLACE_IDS,
  RUN_IDS,
} from '../../src/data/collectibles';
import { DOG_PROFILES } from '../../src/data/dogs';
import { LESSON_IDS, MISSIONS, type MissionDefinition } from '../../src/data/missions';
import { OUTFITS } from '../../src/data/outfits';
import { SECRET_IDS } from '../../src/data/secrets';
import { STORY_CHAPTERS } from '../../src/data/story';
import { STORY_FLAGS } from '../../src/data/storyFlags';
import type { ProgressNews } from '../../src/game/ProgressView';
import { SAVE_KEY, SaveStore } from '../../src/game/save/SaveStore';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { createFakeStorage } from './fakeStorage';

const { keepsakeScore, placeScore } = EXPLORATION_CONFIG;

function drain(progress: ProgressSystem): ProgressNews[] {
  const news: ProgressNews[] = [];
  for (let item = progress.takeNews(); item; item = progress.takeNews()) news.push(item);
  return news;
}

const missionOf = (progress: ProgressSystem, id: string) =>
  progress.getSnapshot().missions.find((mission) => mission.id === id);

/** Does everything there is to do. */
function finish(progress: ProgressSystem): void {
  for (const id of LESSON_IDS) progress.learn(id);
  for (const id of PLACE_IDS) progress.discover(id);
  for (const id of KEEPSAKE_IDS) progress.collect(id);
  for (const id of CHALLENGE_IDS) progress.recordChallenge(id, 200);
  for (const flag of STORY_FLAGS) progress.mark(flag);
  for (const id of SECRET_IDS) progress.uncover(id);
}

describe('the catalogue', () => {
  it('asks only for what exists, and unlocks nothing by a mission that comes later', () => {
    const missions: readonly MissionDefinition[] = MISSIONS;
    const seen = new Set<string>();
    for (const { id, goal, reward, requires } of missions) {
      expect(seen.has(id)).toBe(false);
      for (const before of [requires ?? []].flat())
        expect(seen.has(before), `${id}: ${before}`).toBe(true);
      if (goal.kind === 'missions')
        for (const other of goal.missions) expect(seen.has(other), `${id}: ${other}`).toBe(true);
      seen.add(id);
      expect(reward).toBeGreaterThan(0);
      if (goal.kind === 'keepsakes') expect(goal.count).toBeLessThanOrEqual(KEEPSAKE_IDS.length);
      if (goal.kind === 'places') expect(goal.count).toBeLessThanOrEqual(PLACE_IDS.length);
    }
    for (const outfit of OUTFITS) if ('mission' in outfit) expect(seen).toContain(outfit.mission);
    // A challenge is a run, or played with a dog that exists.
    expect([...Object.keys(DOG_PROFILES), ...RUN_IDS]).toEqual(
      expect.arrayContaining([...CHALLENGE_IDS]),
    );
  });

  it('tells Part Two without a game with a dog, money or a friend', () => {
    const missions: readonly MissionDefinition[] = MISSIONS;
    const first = missions.findIndex(({ id }) => id === 'story-photo');
    const last = missions.findIndex(({ id }) => id === 'story-festival');
    expect(last - first).toBe(13);
    // What is seen, found and said, and nothing else.
    for (const { id, goal } of missions.slice(first, last + 1)) expect(goal.kind, id).toBe('flags');
  });

  it('can be completed', () => {
    const progress = new ProgressSystem();
    finish(progress);
    const view = progress.getSnapshot();
    expect(view.missions.every(({ state }) => state === 'completed')).toBe(true);
    expect(view.outfits.every(({ unlocked }) => unlocked)).toBe(true);
    expect(view.objective).toBeNull();
  });
});

describe('finds', () => {
  it('count once, with their points and a piece of news', () => {
    const progress = new ProgressSystem();
    progress.collect('kite');
    progress.discover('shop');
    expect(progress.score).toBe(keepsakeScore + placeScore);
    expect(drain(progress)).toEqual([
      {
        kind: 'keepsake',
        id: 'kite',
        points: keepsakeScore,
        found: 1,
        total: KEEPSAKE_IDS.length,
      },
      { kind: 'place', id: 'shop', points: placeScore },
    ]);

    const before = progress.getSnapshot();
    for (let i = 0; i < 50; i += 1) {
      progress.collect('kite');
      progress.discover('shop');
      progress.learn('jump');
    }
    expect(progress.score).toBe(before.score);
    expect(drain(progress)).toEqual([]);
  });
});

describe('challenges', () => {
  it('pay what they add to the record and nothing else', () => {
    const progress = new ProgressSystem({ missions: [] });
    expect(progress.recordChallenge('vang', 120)).toEqual({ points: 120, best: 120 });
    for (let i = 0; i < 50; i += 1)
      expect(progress.recordChallenge('vang', 120)).toEqual({ points: 0, best: 120 });
    expect(progress.recordChallenge('vang', 105)).toEqual({ points: 0, best: 120 });
    expect(progress.recordChallenge('vang', 145)).toEqual({ points: 25, best: 145 });
    expect(progress.recordChallenge('muc', 200)).toEqual({ points: 200, best: 200 });
    expect(progress.score).toBe(345);
  });

  it('are not kept for a dog that has none', () => {
    const progress = new ProgressSystem();
    expect(progress.recordChallenge('somebody', 500)).toEqual({ points: 0, best: 0 });
    expect(progress.score).toBe(0);
  });
});

describe('missions', () => {
  it('begin with the controls, one lesson after the other, in any order', () => {
    const progress = new ProgressSystem();
    expect(progress.getSnapshot().objective).toEqual({
      mission: 'first-steps',
      done: 0,
      total: 5,
      lesson: 'walk',
      waits: false,
    });
    progress.learn('jump');
    progress.learn('walk');
    expect(progress.getSnapshot().objective).toMatchObject({ done: 2, lesson: 'look' });
    for (const id of LESSON_IDS) progress.learn(id);
    expect(missionOf(progress, 'first-steps')?.state).toBe('completed');
    // Then the story leads: the friends are waiting.
    expect(progress.getSnapshot().objective).toMatchObject({
      mission: 'story-meet-friends',
      lesson: null,
    });
  });

  it('pay once, and unlock an outfit', () => {
    const progress = new ProgressSystem();
    for (const id of PLACE_IDS.slice(0, 4)) progress.discover(id);
    expect(drain(progress).slice(-2)).toEqual([
      { kind: 'mission', id: 'look-around', points: 50 },
      { kind: 'outfit', id: 'festival' },
    ]);
    expect(progress.score).toBe(4 * placeScore + 50);
  });

  it('stay locked until the one before is done, and then count what was found already', () => {
    const progress = new ProgressSystem();
    expect(missionOf(progress, 'collector')?.state).toBe('locked');
    for (const id of KEEPSAKE_IDS.slice(0, 5)) progress.collect(id);
    expect(missionOf(progress, 'collector')).toMatchObject({
      state: 'active',
      done: 5,
      total: KEEPSAKE_IDS.length,
    });
  });

  it('can wait for several others, and be made of others', () => {
    const missions: MissionDefinition[] = [
      { id: 'a', goal: { kind: 'keepsakes', count: 1 }, reward: 5 },
      { id: 'b', goal: { kind: 'places', count: 1 }, reward: 5 },
      { id: 'both', goal: { kind: 'missions', missions: ['a', 'b'] }, reward: 5 },
      {
        id: 'after',
        goal: { kind: 'lessons', lessons: ['walk'] },
        reward: 5,
        requires: ['a', 'b'],
      },
    ];
    const progress = new ProgressSystem({ missions });
    progress.learn('walk');
    progress.collect('kite');
    expect(missionOf(progress, 'both')).toMatchObject({ state: 'active', done: 1, total: 2 });
    expect(missionOf(progress, 'after')?.state).toBe('locked');
    progress.discover('shop');
    expect(missionOf(progress, 'both')?.state).toBe('completed');
    expect(missionOf(progress, 'after')?.state).toBe('completed');
    expect(progress.score).toBe(keepsakeScore + placeScore + 20);
  });

  it('complete at once when unlocked if there is nothing left to do', () => {
    const missions: MissionDefinition[] = [
      { id: 'b', goal: { kind: 'keepsakes', count: 1 }, reward: 5, requires: 'a' },
      { id: 'a', goal: { kind: 'places', count: 1 }, reward: 5 },
    ];
    const progress = new ProgressSystem({ missions });
    progress.collect('kite');
    expect(missionOf(progress, 'b')?.state).toBe('locked');
    progress.discover('shop');
    expect(progress.getSnapshot().missions.map(({ state }) => state)).toEqual([
      'completed',
      'completed',
    ]);
  });

  it('can ask for a score in a challenge', () => {
    const missions: MissionDefinition[] = [
      { id: 'fast', goal: { kind: 'challenge', challenge: 'muc', score: 200 }, reward: 5 },
    ];
    const progress = new ProgressSystem({ missions });
    progress.recordChallenge('muc', 199);
    expect(missionOf(progress, 'fast')).toMatchObject({ state: 'active', done: 0 });
    progress.recordChallenge('muc', 200);
    expect(missionOf(progress, 'fast')?.state).toBe('completed');
  });
});

describe('the story', () => {
  const chapters = (progress: ProgressSystem) =>
    progress.getSnapshot().story.map(({ id, state, done, total }) => [id, state, done, total]);

  it('never asks anybody to tease, startle or chase off a dog', () => {
    const missions: readonly MissionDefinition[] = MISSIONS;
    const mischief = ['ring', 'lure', 'throw'];
    // Runs, and running along with Bông, who likes to: it is walked up to and never teased.
    const harmless = [...RUN_IDS, 'bong'];
    for (const { id, missionIds } of STORY_CHAPTERS) {
      for (const missionId of missionIds) {
        const { goal } = missions.find((mission) => mission.id === missionId) ?? {};
        expect(goal, `${id}: ${missionId}`).toBeDefined();
        if (goal?.kind === 'challenge') expect(harmless, missionId).toContain(goal.challenge);
        if (goal?.kind === 'lessons')
          expect(goal.lessons.filter((lesson) => mischief.includes(lesson))).toEqual([]);
      }
    }
  });

  it('opens chapter by chapter', () => {
    const progress = new ProgressSystem();
    expect(chapters(progress)).toEqual([
      ['prologue', 'active', 0, 2],
      ['chapter-1', 'locked', 0, 3],
      ['chapter-2', 'locked', 0, 5],
      ['chapter-3', 'locked', 0, 3],
      ['chapter-4', 'locked', 0, 5],
      ['chapter-5', 'locked', 0, 4],
      ['epilogue', 'locked', 0, 1],
      // Part Two.
      ['chapter-6', 'locked', 0, 2],
      ['chapter-7', 'locked', 0, 2],
      ['chapter-8', 'locked', 0, 2],
      ['chapter-9', 'locked', 0, 3],
      ['chapter-10', 'locked', 0, 2],
      ['epilogue-2', 'locked', 0, 3],
    ]);
    // Meeting the friends opens Chapter 1, also for whoever has not tried every button yet.
    progress.mark('met-friends');
    expect(chapters(progress).slice(0, 2)).toEqual([
      ['prologue', 'active', 1, 2],
      ['chapter-1', 'active', 0, 3],
    ]);
    for (const id of LESSON_IDS) progress.learn(id);
    progress.mark('page-found');
    progress.mark('met-bac-tu');
    expect(chapters(progress).slice(0, 2)).toEqual([
      ['prologue', 'completed', 2, 2],
      ['chapter-1', 'active', 2, 3],
    ]);
    progress.mark('page-returned');
    expect(chapters(progress).slice(1, 4)).toEqual([
      ['chapter-1', 'completed', 3, 3],
      ['chapter-2', 'active', 0, 5],
      ['chapter-3', 'locked', 0, 3],
    ]);
  });

  it('pays for what happens in it once, and tells it once', () => {
    const progress = new ProgressSystem();
    progress.mark('met-friends');
    expect(progress.hasFlag('met-friends')).toBe(true);
    expect(progress.score).toBe(50);
    expect(drain(progress)).toEqual([{ kind: 'mission', id: 'story-meet-friends', points: 50 }]);
    const before = progress.getSnapshot();
    progress.mark('met-friends');
    expect(progress.getSnapshot()).toBe(before);
    expect(drain(progress)).toEqual([]);
  });

  it('keeps the order of the story: a page handed back before it was found counts later', () => {
    const progress = new ProgressSystem();
    progress.mark('page-returned');
    expect(missionOf(progress, 'story-return-page')?.state).toBe('locked');
    progress.mark('met-friends');
    progress.mark('page-found');
    expect(missionOf(progress, 'story-return-page')?.state).toBe('completed');
  });

  it('is remembered by its flags, and forgotten on a reset', () => {
    const { storage } = createFakeStorage();
    const first = new ProgressSystem({ store: new SaveStore(storage) });
    first.mark('met-friends');
    first.mark('page-found');
    expect(new SaveStore(storage).load().storyFlagIds).toEqual(['met-friends', 'page-found']);
    const second = new ProgressSystem({ store: new SaveStore(storage) });
    expect(second.hasFlag('page-found')).toBe(true);
    expect(second.hasFlag('page-returned')).toBe(false);
    expect(second.getSnapshot().story).toEqual(first.getSnapshot().story);
    expect(drain(second)).toEqual([]);
    second.reset();
    expect(second.hasFlag('met-friends')).toBe(false);
    expect(chapters(second)[1]).toEqual(['chapter-1', 'locked', 0, 3]);
  });
});

describe('outfits', () => {
  it('can be worn once unlocked', () => {
    const progress = new ProgressSystem();
    expect(progress.wear('lotus')).toBe(false);
    expect(progress.outfit).toBe('football');
    for (const id of KEEPSAKE_IDS.slice(0, 5)) progress.collect(id);
    expect(progress.wear('lotus')).toBe(true);
    expect(progress.outfit).toBe('lotus');
    expect(progress.getSnapshot().outfits.filter(({ worn }) => worn)).toMatchObject([
      { id: 'lotus' },
    ]);
  });
});

describe('news of the day', () => {
  it('comes before all that waits to be told, and only the latest of it', () => {
    const progress = new ProgressSystem({ missions: [] });
    progress.discover('shop');
    progress.discover('banyan');
    progress.tell({ kind: 'day', turn: 'night', day: 1 });
    progress.tell({ kind: 'day', turn: 'morning', day: 2 });
    expect(progress.takeNews()).toEqual({ kind: 'day', turn: 'morning', day: 2 });
    expect(drain(progress).map((news) => ('id' in news ? news.id : news.kind))).toEqual([
      ...['shop', 'banyan'],
    ]);
  });
});

describe('publishing', () => {
  it('gives a new snapshot after a change and the same one otherwise', () => {
    const progress = new ProgressSystem();
    const listener = vi.fn();
    const stop = progress.subscribe(listener);
    const first = progress.getSnapshot();
    expect(progress.getSnapshot()).toBe(first);
    progress.collect('kite');
    expect(progress.getSnapshot()).not.toBe(first);
    progress.collect('kite');
    expect(listener).toHaveBeenCalledOnce();
    stop();
    progress.collect('marbles');
    expect(listener).toHaveBeenCalledOnce();
  });
});

describe('saving', () => {
  it('brings everything back on the next visit, without paying or telling it again', () => {
    const { storage } = createFakeStorage();
    const first = new ProgressSystem({ store: new SaveStore(storage) });
    finish(first);
    first.wear('moonlight');
    const second = new ProgressSystem({ store: new SaveStore(storage) });
    expect(second.getSnapshot()).toEqual(first.getSnapshot());
    expect(drain(second)).toEqual([]);
    expect(second.recordChallenge('vang', 200).points).toBe(0);
  });

  it('writes on a change and only then', () => {
    const { storage } = createFakeStorage();
    const write = vi.spyOn(storage, 'setItem');
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    expect(write).not.toHaveBeenCalled();
    progress.collect('kite');
    progress.collect('kite');
    expect(write).toHaveBeenCalledOnce();
  });

  it('ignores ids that this version does not know', () => {
    const progress = {
      discoveredCollectibleIds: ['kite', 'spaceship'],
      discoveredPlaceIds: ['moon'],
      learnedLessonIds: ['fly'],
      completedMissionIds: ['save-the-world'],
      bestScores: { dragon: 9000, vang: 110 },
      unlockedCosmeticIds: ['cape'],
      wornCosmeticId: 'cape',
      storyFlagIds: ['met-friends', 'met-a-dragon'],
    };
    const { storage } = createFakeStorage({
      [SAVE_KEY]: JSON.stringify({ version: 2, updatedAt: 0, progress }),
    });
    const system = new ProgressSystem({ store: new SaveStore(storage), missions: [] });
    expect(system.hasFlag('met-friends')).toBe(true);
    expect(new SaveStore(storage).load().storyFlagIds).toEqual(['met-friends', 'met-a-dragon']);
    system.mark('page-found');
    expect(new SaveStore(storage).load().storyFlagIds).toEqual(['met-friends', 'page-found']);
    expect(system.score).toBe(keepsakeScore + 110);
    expect(system.outfit).toBe('football');
  });

  it('does not wear what the save does not say is unlocked', () => {
    const { storage } = createFakeStorage();
    const store = new SaveStore(storage);
    store.write({ ...store.load(), wornCosmeticId: 'moonlight' });
    expect(new ProgressSystem({ store }).outfit).toBe('football');
  });

  it('completes on loading what the save already fulfils, e.g. after a mission was eased', () => {
    const { storage } = createFakeStorage();
    const strict = new ProgressSystem({ store: new SaveStore(storage), missions: [] });
    for (const id of PLACE_IDS.slice(0, 4)) strict.discover(id);
    const eased = new ProgressSystem({ store: new SaveStore(storage) });
    expect(missionOf(eased, 'look-around')?.state).toBe('completed');
    expect(drain(new ProgressSystem({ store: new SaveStore(storage) }))).toEqual([]);
  });

  it('takes back nothing that was paid for, even where a mission asks for more by now', () => {
    const { storage } = createFakeStorage();
    const store = new SaveStore(storage);
    // The ten keepsakes that were all there was before Phase 09, and what they were worth.
    store.write({
      ...store.load(),
      discoveredCollectibleIds: KEEPSAKE_IDS.slice(0, 10),
      completedMissionIds: ['keepsakes', 'collector'],
      unlockedCosmeticIds: ['lotus', 'moonlight'],
      wornCosmeticId: 'moonlight',
    });
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    expect(missionOf(progress, 'collector')?.state).toBe('completed');
    expect([progress.score, progress.outfit]).toEqual([10 * keepsakeScore + 300, 'moonlight']);
    expect(drain(progress)).toEqual([]);
  });

  it('leaves "every corner" done for whoever had found the thirteen places there used to be', () => {
    const { storage } = createFakeStorage();
    const store = new SaveStore(storage);
    store.write({
      ...store.load(),
      discoveredPlaceIds: PLACE_IDS.slice(0, 13),
      completedMissionIds: ['look-around', 'every-corner'],
    });
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    expect(PLACE_IDS.length).toBeGreaterThan(13);
    expect(missionOf(progress, 'every-corner')?.state).toBe('completed');
    const before = progress.score;
    expect(before).toBeGreaterThanOrEqual(13 * placeScore + 100);
    // What is new is still there to be found, and pays.
    progress.discover('tea-hill');
    expect(progress.score).toBe(before + placeScore);
  });

  it('says when a save was damaged, and goes on from what could be read', () => {
    const { storage } = createFakeStorage({
      [SAVE_KEY]: JSON.stringify({
        version: 1,
        progress: { discoveredCollectibleIds: ['kite'], bestScores: 'gone' },
      }),
    });
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    expect(progress.hasKeepsake('kite')).toBe(true);
    expect(progress.getSnapshot().saving).toBe('recovered');
    expect(drain(progress)).toEqual([{ kind: 'save', health: 'recovered' }]);
    // It has been written back in good order.
    expect(new SaveStore(storage).load().discoveredCollectibleIds).toEqual(['kite']);
    expect(new ProgressSystem({ store: new SaveStore(storage) }).getSnapshot().saving).toBe('ok');
  });

  it('says once when the browser stops saving, and plays on', () => {
    const { storage, state } = createFakeStorage();
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    state.failing = true;
    progress.discover('shop');
    progress.discover('banyan');
    expect(progress.score).toBe(2 * placeScore);
    expect(progress.getSnapshot().saving).toBe('unavailable');
    expect(drain(progress).filter(({ kind }) => kind === 'save')).toHaveLength(1);
  });

  it('forgets everything on a reset, here and in the browser', () => {
    const { storage, items } = createFakeStorage();
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    const fresh = progress.getSnapshot();
    const listener = vi.fn();
    progress.subscribe(listener);
    finish(progress);
    progress.wear('lotus');
    listener.mockClear();
    progress.reset();
    expect(listener).toHaveBeenCalledOnce();
    expect(progress.getSnapshot()).toEqual(fresh);
    expect(drain(progress)).toEqual([]);
    expect(items.size).toBe(0);
    expect(new ProgressSystem({ store: new SaveStore(storage) }).getSnapshot()).toEqual(fresh);
    // And everything can be found again.
    progress.collect('kite');
    expect(progress.score).toBe(keepsakeScore);
  });
});
