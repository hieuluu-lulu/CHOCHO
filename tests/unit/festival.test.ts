import { InstancedMesh, MeshBasicMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { FIND_COUNT } from '../../shared/village';
import { KEEPSAKE_IDS } from '../../src/data/collectibles';
import { DAY_CONFIG } from '../../src/data/day';
import { LESSON_IDS } from '../../src/data/missions';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { FESTIVAL, STORY_THINGS } from '../../src/data/story';
import { STORY_FLAGS } from '../../src/data/storyFlags';
import { FestivalView } from '../../src/game/entities/Story/FestivalView';
import { SaveStore } from '../../src/game/save/SaveStore';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { StorySystem } from '../../src/game/systems/StorySystem';
import { colorAt, daytimeColors, nightfall, valueAt } from '../../src/game/world/daytime';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { createFakeStorage } from './fakeStorage';
import { createNeighborhoodNav, roam } from './neighborhoodMap';

const DT = 1 / 60;
const AWAY = { x: 0, y: 0, z: 200 };
const { gathering = [], festival, villagers } = NEIGHBORHOOD_STORY;

/** The story as it stands once everything up to a flag has happened. */
function storyUpTo(last: (typeof STORY_FLAGS)[number], storage = createFakeStorage().storage) {
  const progress = new ProgressSystem({ store: new SaveStore(storage) });
  for (const lesson of LESSON_IDS) progress.learn(lesson);
  for (const id of KEEPSAKE_IDS.slice(0, 3)) progress.collect(id);
  for (const challenge of ['shortcut-run', 'bong'] as const)
    progress.recordChallenge(challenge, 100);
  for (const flag of STORY_FLAGS.slice(0, STORY_FLAGS.indexOf(last) + 1)) progress.mark(flag);
  const story = new StorySystem(progress, NEIGHBORHOOD_STORY);
  const pass = (seconds: number, player = AWAY): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) story.update(DT, player);
  };
  const atTheRiver = (): string[] =>
    story.villagers
      .filter(({ placement }) => gathering.includes(placement))
      .map(({ placement }) => placement.id);
  return { progress, story, pass, atTheRiver };
}

describe('the time of day', () => {
  it('goes from day to evening, and on to night', () => {
    const colors = daytimeColors('#ffffff', '#ff0000', '#000000');
    const at = (dusk: number): string => colorAt(colors.day.clone(), colors, dusk).getHexString();
    expect([at(0), at(1), at(2), at(3)]).toEqual(['ffffff', 'ff0000', '000000', '000000']);
    expect([0, 0.5, 1, 1.5, 2].map((dusk) => valueAt(4, 2, 0, dusk))).toEqual([4, 3, 2, 1, 0]);
    expect([0, 1, 1.25, 2, 3].map(nightfall)).toEqual([0, 0, 0.25, 1, 1]);
  });
});

describe('the night by the river', () => {
  it('falls when the lantern is taken, and goes on for a while after the box is open', () => {
    const { progress, story, pass } = storyUpTo('told-lai');
    pass(1);
    expect([story.festive, story.hold, story.restless]).toEqual([false, 0, false]);
    progress.mark('lantern-taken');
    pass(1);
    expect([story.festive, story.opened, story.hold]).toEqual([true, false, FESTIVAL.dusk]);
    // Nobody goes to bed before the box is open.
    expect(story.restless).toBe(true);
    // The story does not turn the clock itself: whoever does takes it to where the story wants it.
    progress.clock.restore({ day: 3, time: DAY_CONFIG.held[2] });
    progress.mark('box-opened');
    pass(FESTIVAL.lingers - 1);
    expect([story.opened, story.hold, story.restless]).toEqual([true, FESTIVAL.dusk, false]);
    // Then the night goes on by itself, and is over with the sun.
    pass(2);
    expect([story.festive, story.opened, story.hold]).toEqual([true, true, 0]);
    progress.clock.restore({ day: 4, time: 0 });
    pass(1);
    expect([story.festive, story.opened, story.hold]).toEqual([false, false, 0]);
    expect(progress.hasFlag('morning-after-box')).toBe(true);
  });

  it('is there for whoever comes back in the middle of it, and over once they have slept', () => {
    const { storage } = createFakeStorage();
    const { progress } = storyUpTo('lantern-taken', storage);
    const back = (): StorySystem =>
      new StorySystem(new ProgressSystem({ store: new SaveStore(storage) }), NEIGHBORHOOD_STORY);
    expect([back().festive, back().hold]).toEqual([true, FESTIVAL.dusk]);
    expect(back().villagers.every(({ isHome }) => !isHome)).toBe(true);
    progress.mark('box-opened');
    expect([back().festive, back().hold]).toEqual([true, 0]);
    progress.mark('morning-after-box');
    expect([back().festive, back().hold]).toEqual([false, 0]);
    expect(back().villagers.every(({ isHome }) => isHome)).toBe(true);
  });

  it('has everybody come down to the river, but nobody before the eyes of the player', () => {
    const { progress, story, pass, atTheRiver } = storyUpTo('told-lai');
    const hanh = villagers.find(({ id }) => id === 'co-hanh') ?? AWAY;
    const beside = { x: hanh.x + 2, y: 0, z: hanh.z };
    progress.mark('lantern-taken');
    pass(5, beside);
    expect(atTheRiver()).not.toContain('co-hanh');
    pass(DT);
    expect(atTheRiver().sort()).toEqual(villagers.map(({ id }) => id).sort());
    // And the talk with which the box is opened can be had there.
    for (const flag of ['lamp-gate', 'lamp-garden', 'lamp-meadow', 'lamp-landing'] as const)
      progress.mark(flag);
    expect(gathering).toContain(story.spotOf('box-opened'));
    // Home again, once it is day and nobody looks.
    progress.mark('box-opened');
    const { box } = festival ?? { box: AWAY };
    pass(FESTIVAL.lingers + 1, box);
    expect(atTheRiver()).toHaveLength(villagers.length);
    pass(DT);
    expect(atTheRiver()).toEqual([]);
  });

  it('has room for everybody there, and for the player to walk up to them', () => {
    const { world } = createNeighborhoodNav();
    const { radius, height, stepHeight } = PLAYER_CONFIG;
    expect(gathering.map(({ id }) => id).sort()).toEqual(villagers.map(({ id }) => id).sort());
    const box = festival?.box ?? AWAY;
    const walk = roam(world, stepHeight, {
      minX: box.x - 14,
      maxX: box.x + 80,
      minZ: -12,
      maxZ: 12,
    });
    for (const { id, x, z } of gathering) {
      expect(world.isCircleFree(x, z, radius, 0.1, height), id).toBe(true);
      expect(Math.hypot(x - box.x, z - box.z), id).toBeLessThan(3);
      const near = walk.spots.filter((spot) => Math.hypot(spot.x - x, spot.z - z) < 1.6);
      expect(near.length, id).toBeGreaterThan(5);
    }
    for (const [index, one] of gathering.entries())
      for (const other of gathering.slice(index + 1))
        expect(Math.hypot(one.x - other.x, one.z - other.z)).toBeGreaterThan(0.8);
    // The poles of the lanterns stand on dry land, and in nobody's way.
    for (const { from, to } of festival?.lines ?? [])
      for (const { x, z } of [from, to]) {
        expect(world.isCircleFree(x, z, 0.1, 0.1, 3)).toBe(true);
        for (const guest of gathering)
          expect(Math.hypot(guest.x - x, guest.z - z)).toBeGreaterThan(0.7);
      }
  });
});

describe('finding things for each other', () => {
  it('has a bit for every thing of the story', () => {
    expect(STORY_THINGS).toHaveLength(FIND_COUNT);
  });

  it('counts for whoever is looking for the same thing', () => {
    const { progress, story } = storyUpTo('photo-mended');
    while (progress.takeNews() !== null);
    expect(story.share('carving-egrets', 'Na')).toBe(true);
    expect(progress.hasFlag('carving-egrets')).toBe(true);
    expect(progress.takeNews()).toEqual({ kind: 'shared', name: 'Na', thing: 'carving-egrets' });
    // Once is enough.
    expect(story.share('carving-egrets', 'Na')).toBe(false);
  });

  it('gives nothing away to whoever has not got that far, and does not walk for anybody', () => {
    const { progress, story } = storyUpTo('photo-mended');
    expect(story.share('key-found', 'Na')).toBe(false);
    expect(progress.hasFlag('key-found')).toBe(false);
    const early = storyUpTo('shortcuts-told');
    expect(early.story.isFound('shortcut-yard')).toBe(false);
    expect(early.story.share('shortcut-yard', 'Na')).toBe(false);
  });
});

describe('the lights of the festival', () => {
  const counted = (view: FestivalView, material: number): number => {
    const mesh = view.object.children[material];
    if (!(mesh instanceof InstancedMesh)) throw new Error('No lanterns there');
    let shown = 0;
    for (let index = 0; index < mesh.count; index += 1) {
      const scale = Math.hypot(...mesh.instanceMatrix.array.slice(index * 16, index * 16 + 3));
      if (scale > 0.01) shown += 1;
    }
    return shown;
  };
  const [POSTS, LANTERNS, AFLOAT] = [0, 1, 2];

  it('are out by day, come on lamp by lamp, and go out on the river with the box', () => {
    if (!festival) throw new Error('No festival');
    const { progress, story, pass } = storyUpTo('told-lai');
    const view = new FestivalView(story, festival, new MeshBasicMaterial());
    const visible = (): boolean => (view.object satisfies Object3D).visible;
    view.update(0);
    expect(visible()).toBe(false);
    progress.mark('lantern-taken');
    progress.clock.restore({ day: 3, time: DAY_CONFIG.held[2] });
    pass(DT);
    view.update(1);
    expect(visible()).toBe(true);
    const hung = counted(view, LANTERNS);
    expect([counted(view, POSTS), counted(view, AFLOAT)]).toEqual([0, 0]);
    expect(hung).toBeGreaterThan(6);
    progress.mark('lamp-garden');
    view.update(2);
    expect([counted(view, POSTS), counted(view, LANTERNS)]).toEqual([1, hung + 1]);
    progress.mark('box-opened');
    pass(DT);
    view.update(3);
    expect(counted(view, AFLOAT)).toBe(0);
    view.update(8);
    const some = counted(view, AFLOAT);
    expect(some).toBeGreaterThan(5);
    view.update(25);
    expect(counted(view, AFLOAT)).toBeGreaterThan(some);
    expect(counted(view, AFLOAT)).toBeGreaterThan(30);
    view.dispose();
  });
});
