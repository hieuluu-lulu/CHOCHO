import { describe, expect, it } from 'vitest';
import { LESSON_IDS } from '../../src/data/missions';
import { STORY_FLAGS } from '../../src/data/storyFlags';
import type { CompassView } from '../../src/game/CompassView';
import { GuideSystem, type GuideSources } from '../../src/game/systems/GuideSystem';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { StorySystem } from '../../src/game/systems/StorySystem';
import { NEIGHBORHOOD_HOME } from '../../src/game/world/neighborhood/home';
import { NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_DOGS } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_FINDS } from '../../src/game/world/neighborhood/neighborhoodFinds';
import {
  NEIGHBORHOOD_BICYCLE,
  NEIGHBORHOOD_ENCOUNTERS,
} from '../../src/game/world/neighborhood/neighborhoodPlay';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { NeighborhoodScene } from '../../src/scenes/NeighborhoodScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';

const SPAWN = { x: NEIGHBORHOOD_SPAWN.x, y: 0, z: NEIGHBORHOOD_SPAWN.z };
const person = (id: string) => {
  const found = NEIGHBORHOOD_STORY.villagers.find((villager) => villager.id === id);
  if (!found) throw new Error(`Nobody called ${id}`);
  return { x: found.x, z: found.z };
};
const thing = (flag: string) => {
  const found = NEIGHBORHOOD_STORY.things.find((placement) => placement.flag === flag);
  if (!found) throw new Error(`Nothing called ${flag}`);
  return { x: found.x, z: found.z };
};
const homeOf = (id: string) => {
  const dog = NEIGHBORHOOD_DOGS.find(({ profile }) => profile.id === id);
  if (!dog) throw new Error(`No dog ${id}`);
  return { x: dog.x, z: dog.z };
};

/** Where the ferry leaves, as whoever runs the pastimes tells. */
const LANDING = { x: -82, z: 6.5 };

/** The hamlet's data with a progress and a play that the test sets as it likes. */
function guiding() {
  const progress = new ProgressSystem();
  const play = {
    riding: false,
    kind: 'none',
    markers: [] as { x: number; z: number }[],
    collected: 0,
    runs: NEIGHBORHOOD_ENCOUNTERS.runs ?? [],
  };
  const hands: { errand: readonly { x: number; z: number }[] | null } = { errand: null };
  const story = new StorySystem(progress, NEIGHBORHOOD_STORY);
  const sources: GuideSources = {
    progress,
    story,
    dogs: NEIGHBORHOOD_DOGS,
    places: NEIGHBORHOOD_FINDS.places,
    ride: {
      get riding() {
        return play.riding;
      },
      bicycle: { position: { x: NEIGHBORHOOD_BICYCLE.x, y: 0, z: NEIGHBORHOOD_BICYCLE.z } },
    },
    encounters: play,
    pastimes: {
      get errand() {
        return hands.errand;
      },
      spotsFor: (lesson) =>
        ['cross-river', 'bring-offering', 'join-feast'].includes(lesson) ? [LANDING] : [],
    },
  };
  const guide = new GuideSystem(sources);
  const spot = (from = SPAWN) => {
    const target = guide.target(from);
    return target ? { x: target.x, z: target.z } : null;
  };
  const learn = (): void => {
    for (const lesson of LESSON_IDS.slice(0, 5)) progress.learn(lesson);
  };
  return { guide, sources, progress, play, hands, spot, learn };
}

describe('where the mission leads', () => {
  it('is nowhere while the controls are tried, and then to the friends', () => {
    const { spot, learn } = guiding();
    expect(spot()).toBeNull();
    learn();
    expect(spot()).toEqual(person('ti'));
  });

  it('follows the story: the page, back to the friends, and to the shop', () => {
    const { progress, spot, learn } = guiding();
    learn();
    progress.mark('met-friends');
    expect(spot()).toEqual(thing('page-found'));
    progress.mark('page-found');
    expect(spot()).toEqual(person('ti'));
    progress.mark('page-returned');
    expect(spot()).toEqual(person('bac-tu'));
  });

  it('leads to the bicycle, to places not yet found, and to the dog a mission is about', () => {
    const { progress, play, spot, learn } = guiding();
    learn();
    for (const flag of ['met-friends', 'page-found', 'page-returned', 'met-bac-tu'] as const)
      progress.mark(flag);
    // Xe đạp và dép tổ ong: to the bicycle, which stands a step from the spawn, until somebody
    // sits on it.
    const upTheLane = { x: 0, y: 0, z: -12 };
    expect(spot()).toBeNull();
    expect(spot(upTheLane)).toMatchObject({ x: NEIGHBORHOOD_BICYCLE.x, z: NEIGHBORHOOD_BICYCLE.z });
    play.riding = true;
    expect(spot(upTheLane)).toBeNull();
    progress.learn('ride');
    progress.learn('throw');
    // The rest of the story comes next; here it is over.
    expect(spot()).toEqual(person('na'));
    for (const flag of STORY_FLAGS) progress.mark(flag);
    for (const id of NEIGHBORHOOD_FINDS.keepsakes.slice(0, 3)) progress.collect(id.id);
    progress.recordChallenge('shortcut-run', 100);
    progress.recordChallenge('bong', 100);

    // Sang sông: to the ferry; and a day in the country goes wherever one likes.
    expect(progress.getSnapshot().objective?.mission).toBe('over-the-river');
    expect(spot()).toEqual(LANDING);
    progress.learn('cross-river');
    // Qua cồn ăn giỗ: from this side of the river, to the ferry again.
    expect(progress.getSnapshot().objective?.mission).toBe('family-feast');
    expect(spot()).toEqual(LANDING);
    for (const lesson of LESSON_IDS.slice(LESSON_IDS.indexOf('catch-fish'))) progress.learn(lesson);
    // Đạp xe quanh làng: to the post of the run.
    expect(progress.getSnapshot().objective?.mission).toBe('village-loop');
    expect(spot()).toEqual(
      NEIGHBORHOOD_ENCOUNTERS.runs?.find(({ id }) => id === 'village-loop')?.start,
    );
    progress.recordChallenge('village-loop', 100);

    // Dạo một vòng: the nearest place that is not discovered yet, wherever the player is.
    const gate = NEIGHBORHOOD_FINDS.places.find(({ id }) => id === 'village-gate');
    expect(spot({ x: 0, y: 0, z: 4 })).toMatchObject({ x: gate?.x, z: gate?.z });
    progress.discover('village-gate');
    expect(spot({ x: 0, y: 0, z: 4 })).not.toMatchObject({ x: gate?.x, z: gate?.z });
    const far = spot({ x: 60, y: 0, z: -20 });
    expect(far?.x).toBeGreaterThan(40);
    for (const { id } of NEIGHBORHOOD_FINDS.places.slice(0, 5)) progress.discover(id);

    // Kỷ vật tuổi thơ is a search: nothing points at what is to be found.
    expect(progress.getSnapshot().objective?.mission).toBe('keepsakes');
    expect(spot()).toBeNull();
    for (const { id } of NEIGHBORHOOD_FINDS.keepsakes.slice(0, 5)) progress.collect(id);
    // The bell is tried out from the post it is started at.
    expect(progress.getSnapshot().objective?.mission).toBe('bell-ride');
    expect(spot()).toEqual({ x: 62, z: 4.4 });
    progress.recordChallenge('bell-ride', 100);
    expect(progress.getSnapshot().objective?.mission).toBe('escape-vang');
    expect(spot()).toEqual(homeOf('vang'));
    progress.recordChallenge('vang', 100);
    expect(spot()).toEqual(homeOf('muc'));
  });

  it('leads along a route while a dog is followed, and nowhere while one is after the player', () => {
    const { play, spot, learn } = guiding();
    learn();
    play.kind = 'pursuit';
    play.markers = [
      { x: 1, z: 2 },
      { x: 3, z: 4 },
    ];
    expect(spot()).toEqual({ x: 1, z: 2 });
    play.collected = 1;
    expect(spot()).toEqual({ x: 3, z: 4 });
    play.collected = 2;
    expect(spot()).toBeNull();
    // The markers of a run are gone after in the same way.
    play.kind = 'run';
    play.collected = 1;
    expect(spot()).toEqual({ x: 3, z: 4 });
    play.kind = 'escape';
    expect(spot()).toBeNull();
  });

  it('leads to where the thing in their hands belongs, whatever the mission is', () => {
    const { play, hands, spot, learn } = guiding();
    hands.errand = [{ x: 500, z: 0 }, LANDING];
    expect(spot()).toEqual(LANDING);
    learn();
    expect(spot()).toEqual(LANDING);
    // But for a dog that is being followed, there is time for that later.
    [play.kind, play.markers] = ['pursuit', [{ x: 3, z: 4 }]];
    expect(spot({ ...SPAWN, z: SPAWN.z + 30 })).toEqual({ x: 3, z: 4 });
    [play.kind, hands.errand] = ['none', null];
    expect(spot()).toEqual(person('ti'));
  });

  it('says nothing more once the player has arrived', () => {
    const { spot, learn } = guiding();
    learn();
    const { x, z } = person('ti');
    expect(spot({ x: x - 4, y: 0, z })).not.toBeNull();
    expect(spot({ x: x - 2, y: 0, z })).toBeNull();
  });
});

describe('what the compass is told', () => {
  it('has the heading and the way to the target in steps, and the distance in meters', () => {
    const { guide, learn } = guiding();
    learn();
    const ti = person('ti');
    const view = guide.view(0.5, SPAWN);
    // Steps of three degrees.
    expect(view.heading).toBeCloseTo(0.5, 1);
    expect(Math.round(view.heading / (Math.PI / 60))).toBeCloseTo(view.heading / (Math.PI / 60));
    expect(view.target?.distance).toBe(Math.round(Math.hypot(ti.x - SPAWN.x, ti.z - SPAWN.z)));
    // North and a little to the right: a small angle below zero.
    expect(view.target?.bearing).toBeLessThan(0);
    expect(view.target?.bearing).toBeGreaterThan(-0.3);
    // Straight west of the player the bearing is a quarter turn to the left.
    const west = guide.view(0, { x: ti.x + 10, y: 0, z: ti.z });
    expect(west.target?.bearing).toBeCloseTo(Math.PI / 2);
  });

  it('is the same object until something of it changes by a step', () => {
    const { guide, learn } = guiding();
    const idle = guide.view(0, SPAWN);
    expect(idle).toEqual({ heading: 0, target: null, home: null, friends: [] });
    expect(guide.view(0.01, SPAWN)).toBe(idle);
    expect(guide.view(0.2, SPAWN)).not.toBe(idle);
    learn();
    const led = guide.view(0.2, SPAWN);
    expect(guide.view(0.2, { ...SPAWN, x: SPAWN.x + 0.05 })).toBe(led);
    expect(guide.view(0.2, { ...SPAWN, z: SPAWN.z - 2 })).not.toBe(led);
  });
});

describe('the way home', () => {
  const { yard, room, garden, puppy, nameBoards } = NEIGHBORHOOD_HOME;
  const YARD = { ...yard, y: 0 };
  const { sources } = guiding();
  const guide = new GuideSystem({ ...sources, house: NEIGHBORHOOD_HOME });

  it('is always there, wherever the mission leads, until one is at home', () => {
    // From the spawn it is up the lane and to the left.
    const { home, target } = guide.view(0, SPAWN);
    expect(target).toBeNull();
    expect(home?.bearing).toBeGreaterThan(0);
    expect(home?.bearing).toBeLessThan(Math.PI / 2);
    expect(home?.distance).toBe(Math.round(Math.hypot(yard.x - SPAWN.x, yard.z - SPAWN.z)));
    expect(guide.view(0, { x: 600, y: 0, z: -40 }).home?.distance).toBeGreaterThan(600);
    for (const lesson of LESSON_IDS.slice(0, 5)) sources.progress.learn(lesson);
    const led = guide.view(0, SPAWN);
    expect([led.target, led.home].includes(null)).toBe(false);
  });

  it('is shown no more in the yard, in the house, and right before the gate', () => {
    const corners = [
      ...[room.minX, room.maxX].flatMap((x) => [room.minZ, room.maxZ].map((z) => ({ x, z }))),
      ...[...garden.beds, puppy.nest, yard, ...nameBoards],
    ];
    for (const { x, z } of corners) expect(guide.view(0, { x, y: 0, z }).home).toBeNull();
    expect(guide.view(0, { ...YARD, z: YARD.z - 12 }).home).not.toBeNull();
  });
});

describe('the compass in the game', () => {
  const DT = 1 / 60;

  it('is told a few times a second while playing, and not at all behind the title', () => {
    const seen: CompassView[] = [];
    const progress = new ProgressSystem();
    for (const lesson of LESSON_IDS.slice(0, 5)) progress.learn(lesson);
    const scene = new NeighborhoodScene(createFakeAssets(), {
      progress,
      onCompass: (compass) => seen.push(compass),
    });
    const run = (seconds: number, actions = actionsWith({})): void => {
      for (let i = 0; i < Math.round(seconds / DT); i += 1) scene.update(DT, actions);
    };
    // At the spawn the friends are 25 m up the lane, a little to the right.
    expect(seen).toHaveLength(1);
    expect(seen[0]?.heading).toBe(0);
    expect(seen[0]?.target?.distance).toBe(25);
    run(2);
    expect(seen).toHaveLength(1);

    // Walking towards them counts the meters down; turning the camera turns the dial.
    run(2, actionsWith({ moveY: 1, sprint: true }));
    expect(seen.at(-1)?.target?.distance).toBeLessThan(20);
    const before = seen.length;
    run(0.5, actionsWith({ lookX: 0.02 }));
    expect(seen.at(-1)?.heading).toBeLessThan(-0.4);
    // Fifteen times a second at the most.
    expect(seen.length - before).toBeLessThanOrEqual(9);

    scene.present('title');
    const told = seen.length;
    run(3, actionsWith({ lookX: 0.05, moveY: 1 }));
    // One report for being put back at the spawn, and then silence.
    expect(seen.length).toBe(told);
    scene.dispose();
  });
});
