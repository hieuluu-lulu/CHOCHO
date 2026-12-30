import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { DIALOGUES, type StoryDialogue } from '../../src/data/dialogues';
import type { FolkPlacement, FolkTask } from '../../src/data/folk';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { SPEAKER_IDS, STORY_CONFIG, type SpeakerId } from '../../src/data/story';
import { WAKING } from '../../src/data/waking';
import type { Visitor } from '../../src/game/entities/Fauna/AnimalBody';
import { Football } from '../../src/game/pastimes/football/Football';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { FolkSystem } from '../../src/game/systems/FolkSystem';
import { Hush } from '../../src/game/systems/Hush';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { NO_STORY, StorySystem, type AreaStory } from '../../src/game/systems/StorySystem';
import { isInside } from '../../src/game/pastimes/HomePlaces';
import { NEIGHBORHOOD_HOME } from '../../src/game/world/neighborhood/home';
import { NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import { neighbourRoom } from '../../src/game/world/neighborhood/neighbourHomes';
import { NEIGHBOUR_IDS } from '../../src/game/world/neighborhood/neighbourPlan';
import { NEIGHBORHOOD_DOGS } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { SlumberStage } from '../../src/scenes/SlumberStage';
import { createRandom } from '../../src/utils/createRandom';
import { DT, setupField, VANG_HOME } from './encounterField';
import { createNeighborhoodNav, roam } from './neighborhoodMap';
import { launchFerry, playRiver, Traveller } from './riverPlay';
import { Child } from './trading';

const TALKS: readonly StoryDialogue[] = DIALOGUES;
const [SOUTH, NORTH] = [1, -1];

/** The village asleep, or awake, before somebody at the origin who looks north or south. */
function gazing(asleep = false) {
  const hush = new Hush();
  hush.asleep = asleep;
  const turn = (dirZ: number): void => {
    hush.look(0, 0, 0, dirZ);
  };
  turn(SOUTH);
  return { hush, turn };
}

describe('who is seen to go to bed', () => {
  it('is whoever stands in the picture, or right beside the player', () => {
    const hush = new Hush();
    // Nobody knows yet where the player looks: better to wait.
    expect(hush.sees(0, 20)).toBe(true);
    hush.look(0, 0, 0, 5);
    expect([hush.sees(0, 20), hush.sees(8, 20), hush.sees(0, -2)]).toEqual([true, true, true]);
    expect([hush.sees(0, -20), hush.sees(20, 2)]).toEqual([false, false]);
    // Too far away to be made out.
    expect(hush.sees(0, 90)).toBe(false);
    hush.blind = true;
    expect(hush.sees(0, 20)).toBe(false);
  });

  it('is nobody of the crowd: they leave and come back behind the player', () => {
    const world = new CollisionWorld([], { minX: -99, maxX: 99, minZ: -99, maxZ: 99 });
    const { hush, turn } = gazing();
    const at = (z: number, task: FolkTask, seed: number): FolkPlacement => {
      return { x: 0, z, yaw: 0, task, seed };
    };
    const people = [at(10, 'chat', 1), at(-10, 'chat', 2), at(-12, 'plant', 3)];
    const folk = new FolkSystem(world, [{ id: 'street', people }], undefined, hush);
    const nobody: Visitor = { x: 0, z: 0, facing: 0, speed: 0, riding: false };
    const homeAfter = (dirZ: number): boolean[] => {
      turn(dirZ);
      folk.update(DT, nobody);
      return (folk.groups[0]?.people ?? []).map(({ home }) => home);
    };
    expect(homeAfter(SOUTH)).toEqual([false, false, false]);
    const bodies = (folk.groups[0]?.people ?? []).map(({ solid }) => solid);
    const floors = bodies.map(({ minY }) => minY);
    // On a night on which the village stays up the fields are left alone all the same.
    folk.night = true;
    expect(homeAfter(NORTH)).toEqual([false, false, false]);
    expect(homeAfter(SOUTH)).toEqual([false, false, true]);
    hush.asleep = true;
    expect(homeAfter(SOUTH)).toEqual([false, true, true]);
    expect(homeAfter(NORTH)).toEqual([true, true, true]);
    // Nobody bumps into somebody who is not there.
    expect(Math.max(...bodies.map(({ maxY }) => maxY))).toBeLessThan(-100);
    [hush.asleep, folk.night] = [false, false];
    expect(homeAfter(SOUTH)).toEqual([true, false, false]);
    expect(homeAfter(NORTH)).toEqual([false, false, false]);
    bodies.forEach(({ minY }, index) => {
      expect(minY).toBeCloseTo(floors[index] ?? NaN, 6);
    });
  });
});

const TI = { id: 'ti', x: 0, z: 10, facing: 0, solid: true } as const;
const NA = { id: 'na', x: 0, z: -10, facing: 0, solid: true } as const;
const BEDS = [
  { ...TI, x: 30, sign: { x: 30, y: 1.7, z: 8 } },
  { ...NA, x: -30, z: 5, lies: 0.4 },
];
const STREET: AreaStory = { ...NO_STORY, villagers: [TI, NA], beds: BEDS };

function village() {
  const { hush, turn } = gazing();
  const progress = new ProgressSystem();
  const greeted: string[] = [];
  const story = new StorySystem(progress, STREET, { onGreeting: (id) => greeted.push(id) }, hush);
  const step = (dirZ: number): string => {
    turn(dirZ);
    story.update(DT, { x: 0, y: 0, z: 0 });
    return SPEAKER_IDS.filter((id) => story.isAsleep(id)).join();
  };
  /** Wakes somebody up, and hears them out. */
  const wake = (id: SpeakerId): string[] => {
    const said: string[] = [];
    expect(story.talkTo(id)).toBe(true);
    for (let line = 0; line < 20 && story.dialogue; line += 1) {
      said.push(story.dialogue.line);
      story.advance();
    }
    story.update(STORY_CONFIG.talkPause + DT, { x: 0, y: 0, z: 90 });
    return said;
  };
  return { hush, progress, story, greeted, step, wake };
}

describe('everybody of the story at night', () => {
  it('goes to bed unseen, and is back in the morning', () => {
    const { hush, story, greeted, step } = village();
    expect(step(SOUTH)).toBe('');
    hush.asleep = true;
    expect(step(SOUTH)).toBe('na');
    expect(step(NORTH)).toBe('ti,na');
    const [ti] = story.villagers;
    expect(ti?.placement).toBe(BEDS[0]);
    // Nobody waves in their sleep.
    const waves = greeted.length;
    for (let i = 0; i < 60; i += 1) step(SOUTH);
    expect(greeted).toHaveLength(waves);
    hush.asleep = false;
    // Tí's place on the street is before the player's eyes; Na's is not.
    expect(step(SOUTH)).toBe('ti');
    expect(step(NORTH)).toBe('');
    expect(story.villagers.map(({ placement }) => placement)).toEqual([TI, NA]);
  });

  it('says so when woken, and then tells what there is to tell', () => {
    const { hush, progress, step, wake } = village();
    [hush.asleep, hush.blind] = [true, true];
    expect(step(SOUTH)).toBe('ti,na');
    // The list is news, at any hour: the story never has to wait for the morning.
    expect(wake('ti').slice(0, 3)).toEqual(['abed-ti-1', 'intro-1', 'intro-2']);
    expect(progress.hasFlag('met-friends')).toBe(true);
    // And without any: good night.
    expect(wake('na')).toEqual(['abed-na-1', 'abed-na-2']);
    expect(wake('na')).toEqual(['abed-na-1', 'abed-na-2']);
    hush.asleep = false;
    expect(step(SOUTH)).toBe('');
    expect(wake('na')[0]).not.toContain('abed');
  });

  it('has to be shaken, sits up, and only then talks; and lies down again', () => {
    const { hush, story, step } = village();
    [hush.asleep, hush.blind] = [true, true];
    step(SOUTH);
    const [ti] = story.villagers;
    if (!ti) throw new Error('Nobody');
    expect([ti.asleep, ti.waking.up]).toEqual([true, 0]);
    expect(story.approach('ti', { x: 0, z: 0 })).toBe(ti.behindDoor ? 'knock' : 'nudge');
    // Not a word yet, and nobody else can be spoken to.
    expect([story.active, story.rousing, story.ready]).toEqual([false, true, false]);
    expect(story.approach('na', { x: 0, z: 0 })).toBeNull();
    for (let time = 0; time < WAKING.rise * 0.8; time += DT) step(SOUTH);
    expect(story.active).toBe(false);
    expect(ti.waking.up).toBeGreaterThan(0.7);
    for (let time = 0; time < WAKING.rise * 0.3; time += DT) step(SOUTH);
    expect(story.dialogue?.line).toBe('abed-ti-1');
    expect([story.rousing, ti.waking.listens]).toEqual([false, true]);
    // They stay up for as long as one talks with them, and a moment more.
    for (let time = 0; time < 6; time += DT) step(SOUTH);
    expect(ti.waking.listens).toBe(true);
    story.skip();
    for (let time = 0; time < WAKING.stays + WAKING.settle + 0.2; time += DT) step(SOUTH);
    expect([ti.asleep, ti.waking.up]).toEqual([true, 0]);
  });

  it('is spoken to at once while still sitting up, and let alone when a dog gives chase', () => {
    const { hush, story, step } = village();
    [hush.asleep, hush.blind] = [true, true];
    step(SOUTH);
    story.approach('na', { x: 0, z: 0 });
    for (let time = 0; time < WAKING.rise + 0.1; time += DT) step(SOUTH);
    story.skip();
    for (let time = 0; time < STORY_CONFIG.talkPause + 0.1; time += DT) step(SOUTH);
    expect(story.approach('na', { x: 0, z: 0 })).toBe('talk');
    expect(story.active).toBe(true);
    story.abort();
    for (let time = 0; time < 5; time += DT) step(SOUTH);
    story.approach('na', { x: 0, z: 0 });
    story.abort();
    for (let time = 0; time < 5; time += DT) step(SOUTH);
    expect([story.active, story.rousing]).toEqual([false, false]);
  });

  it('loses nothing to whoever skips the yawning', () => {
    const { hush, progress, story, step } = village();
    [hush.asleep, hush.blind] = [true, true];
    step(SOUTH);
    story.talkTo('ti');
    expect(story.dialogue?.line).toBe('abed-ti-1');
    story.skip();
    expect(story.active).toBe(false);
    expect(progress.hasFlag('met-friends')).toBe(true);
  });

  it('has a bed, a sleepy word, and a door one can get to without waking a dog', () => {
    const { villagers, beds = [] } = NEIGHBORHOOD_STORY;
    expect(beds.map(({ id }) => id).sort()).toEqual([...SPEAKER_IDS].sort());
    expect(villagers.map(({ id }) => id).sort()).toEqual([...SPEAKER_IDS].sort());
    const { world } = createNeighborhoodNav();
    const [xs, zs] = [beds.map(({ x }) => x), beds.map(({ z }) => z)];
    const reach = roam(world, PLAYER_CONFIG.stepHeight, {
      minX: Math.min(...xs) - 6,
      maxX: Math.max(...xs) + 6,
      minZ: Math.min(...zs) - 6,
      maxZ: Math.max(...zs, NEIGHBORHOOD_SPAWN.z) + 6,
    });
    for (const { id, x, y = 0, z, facing, lies } of beds) {
      const talk = TALKS.filter(({ abed, by }) => abed === true && by.includes(id));
      expect(talk, id).toHaveLength(1);
      expect(talk[0]?.lines.length, id).toBe(2);
      // One stands before the door, or beside the hammock, close enough to be heard.
      const { talkRange } = STORY_CONFIG;
      const near = [0.8, 1.2, 1.6, 2, 2.4].flatMap((away) =>
        [-0.8, -0.4, 0, 0.4, 0.8].map((turn) => ({
          x: x - Math.sin(facing + turn) * away,
          z: z - Math.cos(facing + turn) * away,
        })),
      );
      const heard = near.filter(
        (spot) => reach.reaches(spot.x, spot.z) || reach.reaches(spot.x, spot.z, y),
      );
      expect(heard.length, id).toBeGreaterThan(0);
      expect(talkRange).toBeGreaterThan(2.4);
      // Bông by the river only ever runs off, and is glad of company.
      for (const dog of NEIGHBORHOOD_DOGS.filter(({ profile }) => profile.reaction === 'chase')) {
        const away = Math.hypot(dog.x - x, dog.z - z);
        expect(away, `${id} and ${dog.profile.id}`).toBeGreaterThan(dog.profile.triggerRadius);
      }
      // Whoever has a bed has it in a house: their own, or the player's.
      const own = NEIGHBOUR_IDS.find((neighbour) => neighbour === id);
      const room = own && neighbourRoom(own);
      const housed = room
        ? x > room.minX && x < room.maxX && z > room.minZ && z < room.maxZ
        : isInside(NEIGHBORHOOD_HOME, { x, y, z });
      expect(housed, id).toBe(lies !== undefined);
    }
  });
});

describe('dogs at night', () => {
  it('lie down where they are, and wake up only for whoever comes close', () => {
    const { dogs, dog, player, step } = setupField();
    const vang = dog('vang');
    const awake = vang.profile.detectionRadius;
    const watch = (away: number, seconds: number): string => {
      Object.assign(player.position, { x: VANG_HOME.x - away, z: VANG_HOME.z });
      for (let i = 0; i < seconds / DT; i += 1) step();
      return vang.brain.state;
    };
    dogs.doze(true);
    // A minute is more than any dog rests by day, before it goes for a stroll.
    expect(watch(awake * 3, 60)).toBe('IDLE');
    expect(vang.asleep).toBe(true);
    expect(watch(awake * 0.8, 4)).toBe('IDLE');
    expect(vang.asleep).toBe(true);
    expect(watch(awake * 0.4, 1)).not.toBe('IDLE');
    expect(vang.asleep).toBe(false);
  });

  it('get up in the morning', () => {
    const { dogs, dog, step } = setupField();
    dogs.doze(true);
    for (let i = 0; i < 60; i += 1) step();
    expect(dog('muc').asleep).toBe(true);
    dogs.doze(false);
    expect(dog('muc').asleep).toBe(false);
    let strolled = false;
    for (let i = 0; i < 60 / DT; i += 1) {
      step();
      strolled ||= dog('muc').brain.state === 'WANDER';
    }
    expect(strolled).toBe(true);
  });
});

describe('the ferry at night', () => {
  it('goes home from the other side, and is tied up there until the morning', () => {
    const ferry = launchFerry();
    const nobody = new Traveller();
    nobody.position.set(400, 0, 400);
    const run = (seconds: number, done: () => boolean = () => false): boolean => {
      for (let time = 0; time < seconds && !done(); time += DT) ferry.update(DT, nobody);
      return done();
    };
    expect(run(120, () => ferry.side === 'islet' && !ferry.crossing)).toBe(true);
    ferry.hushed = true;
    expect(ferry.resting).toBe(false);
    expect(run(90, () => ferry.resting)).toBe(true);
    expect(ferry.side).toBe('village');
    const { x, z } = ferry.position;
    run(240);
    expect([ferry.position.x, ferry.position.z]).toEqual([x, z]);
    expect(ferry.arrivalAt('islet')).toBe(Infinity);
    ferry.hushed = false;
    expect(run(120, () => ferry.side === 'islet' && !ferry.crossing)).toBe(true);
  });

  it('leaves whoever calls to a boat of the night market', () => {
    const { ferry, lift, player, traffic, until, standAt } = playRiver({ withFerry: true });
    if (!ferry) throw new Error('No ferry');
    ferry.hushed = true;
    until('the ferry is tied up', () => ferry.resting, 200);
    standAt('village');
    expect(lift.action).not.toBeNull();
    lift.interact(player);
    until(
      'a boat has come',
      () => traffic.lyingAt('village') !== null,
      200,
      () => {
        standAt('village');
      },
    );
    expect(ferry.resting).toBe(true);
  });
});

describe('play at night', () => {
  it('finds the football field empty, also for whoever is still playing at bedtime', () => {
    const { football: field } = NEIGHBORHOOD_PASTIMES;
    if (!field) throw new Error('No field');
    const hush = new Hush();
    hush.blind = true;
    const game = new Football(field, [], createRandom(3), () => undefined, {
      ...{ hush, ways: null },
      open: () => !hush.asleep,
    });
    const child = new Child();
    child.goTo({ x: field.x, z: (field.north + field.south) / 2 });
    game.update(DT, child);
    expect(game.distanceFrom(child.position, false)).toBeLessThan(Infinity);
    game.interact(child);
    expect(game.active).toBe(true);
    hush.asleep = true;
    game.update(DT, child);
    // Nobody leaves in the middle of a match.
    expect([game.active, game.deserted]).toEqual([true, false]);
    game.leave();
    game.update(DT, child);
    expect([game.active, game.deserted]).toEqual([false, true]);
    expect(game.distanceFrom(child.position, false)).toBe(Infinity);
    hush.asleep = false;
    game.update(DT, child);
    expect(game.deserted).toBe(false);
  });
});

describe('the lamps and the snoring', () => {
  it('has a village that sleeps already when a visit begins, and else turns in slowly', () => {
    const { hush, story } = village();
    const snores: string[] = [];
    const stage = new SlumberStage({
      hush,
      villagers: story.villagers,
      others: () => [],
      dogs: [],
      onSnore: ({ x }) => snores.push(String(x)),
    });
    const camera = new PerspectiveCamera();
    const run = (seconds: number, asleep: boolean, blind = false): void => {
      for (let time = 0; time < seconds; time += DT) {
        stage.step(DT, asleep, blind, camera);
        story.update(DT, { x: 0, y: 0, z: 90 });
      }
    };
    run(DT / 2, true);
    expect(stage.dark).toBe(1);
    expect([story.isAsleep('ti'), story.isAsleep('na')]).toEqual([true, true]);
    run(10, true);
    expect(new Set(snores)).toEqual(new Set(['30', '-30']));
    expect(snores.length).toBeLessThan(8);
    stage.update(1, 0, { x: 0, z: 0 });
    const [letters] = stage.object.children;
    expect(letters).toMatchObject({ visible: true, count: 6 });
    // In the morning one window lights up after the other.
    run(2, false);
    expect(stage.dark).toBeGreaterThan(0.5);
    run(12, false);
    expect(stage.dark).toBe(0);
    // Whoever has their eyes shut does not see it grow dark.
    run(DT / 2, true, true);
    expect(stage.dark).toBe(1);
  });
});
