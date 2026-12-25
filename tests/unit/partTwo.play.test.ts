import { describe, expect, it } from 'vitest';
import { KEEPSAKE_IDS } from '../../src/data/collectibles';
import { LESSON_IDS } from '../../src/data/missions';
import { STORY_CONFIG } from '../../src/data/story';
import { STORY_FLAGS, type StoryFlag } from '../../src/data/storyFlags';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { playHamlet } from './hamletPlay';
import { createNeighborhoodNav } from './neighborhoodMap';
import { twoWindows } from './twoWindows';

/** Whoever has come this far in the story, on an earlier visit. */
function cameTo(last: StoryFlag): ProgressSystem {
  const progress = new ProgressSystem();
  for (const lesson of LESSON_IDS) progress.learn(lesson);
  for (const id of KEEPSAKE_IDS.slice(0, 3)) progress.collect(id);
  for (const challenge of ['shortcut-run', 'bong'] as const)
    progress.recordChallenge(challenge, 100);
  for (const flag of STORY_FLAGS.slice(0, STORY_FLAGS.indexOf(last) + 1)) progress.mark(flag);
  while (progress.takeNews() !== null);
  return progress;
}

const placeOf = (flag: string): { x: number; z: number } => {
  const place = NEIGHBORHOOD_STORY.things.find((thing) => thing.flag === flag);
  if (!place) throw new Error(`Nothing called ${flag}`);
  return place;
};

describe('Part Two in the village', () => {
  const { nav } = createNeighborhoodNav();

  it('begins with a photograph behind the list, which one gets to look at', () => {
    const progress = cameTo('snack-delivered');
    const { scene, hud, step, run, goTo, until, info } = playHamlet(nav, progress);
    expect(progress.getSnapshot().objective?.mission).toBe('story-photo');
    const na = NEIGHBORHOOD_STORY.villagers.find(({ id }) => id === 'na');
    if (!na) throw new Error('Na is not there');
    goTo(na.x - Math.sin(na.facing) * 1.7, na.z - Math.cos(na.facing) * 1.7, true, 0.45);
    until('Na can be spoken to', () => hud().prompt?.action === 'talk', 5);
    step({ interactPressed: true });
    expect(hud().dialogue?.line).toBe('photo-1');
    step({ skipPressed: true });
    run(STORY_CONFIG.talkPause + 0.1);
    const photo = placeOf('photo-seen');
    goTo(photo.x - 0.5, photo.z, true, 0.4);
    until('it is in the hand', () => hud().notice === 'torn-photo', 3);
    expect(String(info()['progress.story']).split(',')).toContain('photo-seen');
    // Walking off puts it away.
    goTo(photo.x - 4, photo.z - 5, true, 0.5);
    expect(hud().notice).toBeNull();
    scene.dispose();
  }, 120_000);

  it('ends at the river: lamp after lamp, everybody round the box, and lanterns on the water', () => {
    const progress = cameTo('lantern-taken');
    const { scene, hud, step, run, goTo, until, info } = playHamlet(nav, progress);
    expect(info()['story.festive']).toBe(true);
    goTo(0, -2.4, true, 0.6);
    expect(info().lantern).toBe(true);
    for (const flag of ['lamp-gate', 'lamp-garden', 'lamp-meadow', 'lamp-landing']) {
      const { x } = placeOf(flag);
      goTo(x, 5, true, 0.8, 30);
      expect(progress.hasFlag(flag as StoryFlag), flag).toBe(true);
    }
    expect(progress.getSnapshot().objective?.mission).toBe('story-festival');
    goTo(-76.6, 4.6, true, 0.5);
    until('somebody has something to say', () => hud().prompt?.action === 'talk', 5);
    const bacTu = NEIGHBORHOOD_STORY.gathering?.find(({ id }) => id === 'bac-tu');
    goTo((bacTu?.x ?? 0) + 0.3, (bacTu?.z ?? 0) + 1, false, 0.45);
    until('it is bác Tư', () => hud().prompt?.target === 'bac-tu', 5);
    step({ interactPressed: true });
    expect(hud().dialogue?.line).toBe('festival-1');
    step({ skipPressed: true });
    expect(hud()).toMatchObject({ notice: 'mended-photo', prompt: { action: 'close' } });
    run(1);
    expect(info()['day.dusk']).toBeGreaterThan(1);
    expect(progress.getSnapshot().story.every(({ state }) => state === 'completed')).toBe(true);
    expect(progress.wear('lantern-night')).toBe(true);
    scene.dispose();
  }, 120_000);
});

describe('two friends in the story', () => {
  it('find things for each other, and wave back', async () => {
    const { ti, na, step, run, until, dispose } = await twoWindows({}, ['met-friends']);
    run(0.5);
    for (const { progress } of [ti, na]) while (progress.takeNews() !== null);
    const page = placeOf('page-found');
    until(
      'Tí has the page',
      () => ti.progress.hasFlag('page-found'),
      20,
      () => ti.towards(page.x, page.z, true),
    );
    // Na has not moved, and has it a moment later.
    expect(na.progress.hasFlag('page-found')).toBe(false);
    until('Na has heard of it', () => na.progress.hasFlag('page-found'), 1);
    until('it is in the news', () => na.hud().news?.kind === 'shared', 8);
    expect(na.hud().news).toEqual({ kind: 'shared', name: 'Tí', thing: 'page-found' });
    expect(ti.hud().news?.kind).not.toBe('shared');

    // Back to each other, and a wave.
    const clear = (): boolean => [ti, na].every(({ hud }) => hud().prompt === null);
    until(
      'they stand together',
      () => ti.distanceTo(na.read('x'), na.read('z')) < 3 && clear(),
      20,
      () => ti.towards(na.read('x') + 1, na.read('z') + 1.5),
    );
    step({ interactPressed: true });
    run(1);
    expect(ti.progress.hasSecret('wave-back')).toBe(false);
    step({}, { interactPressed: true });
    until(
      'both have found it',
      () => [ti, na].every(({ progress }) => progress.hasSecret('wave-back')),
      2,
    );
    dispose();
  }, 120_000);
});
