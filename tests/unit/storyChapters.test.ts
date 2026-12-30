import { describe, expect, it } from 'vitest';
import { DAY_BEGINS, DAY_CONFIG } from '../../src/data/day';
import { DIALOGUES, lineId } from '../../src/data/dialogues';
import { DOG_PROFILES } from '../../src/data/dogs';
import { FAIR_HOURS } from '../../src/data/fair';
import { LESSON_IDS, MISSIONS, type MissionDefinition } from '../../src/data/missions';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import {
  EVENING,
  FESTIVAL,
  SPEAKER_IDS,
  STORY_CHAPTERS,
  STORY_CONFIG,
  type SpeakerId,
  type StoryEvent,
} from '../../src/data/story';
import { STORY_FLAGS } from '../../src/data/storyFlags';
import { SaveStore } from '../../src/game/save/SaveStore';
import { DoorWatch } from '../../src/game/systems/DoorWatch';
import { Hush } from '../../src/game/systems/Hush';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { StorySystem } from '../../src/game/systems/StorySystem';
import { YARD_GATE } from '../../src/game/world/neighborhood/buildCommunalYard';
import { createHomeRoads } from '../../src/game/world/neighborhood/homeRoads';
import { PRECINCT } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_DOGS } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_FINDS } from '../../src/game/world/neighborhood/neighborhoodFinds';
import { NEIGHBORHOOD_SAFE_ZONE } from '../../src/game/world/neighborhood/neighborhoodPlay';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { createFakeStorage } from './fakeStorage';
import { DT, playHamlet } from './hamletPlay';
import { createNeighborhoodNav, roam } from './neighborhoodMap';

const { nav, world } = createNeighborhoodNav();
const homeward = { world, roads: createHomeRoads(world, nav.graph), doors: new DoorWatch() };
const { radius, height } = PLAYER_CONFIG;
const DEFINITIONS: readonly MissionDefinition[] = MISSIONS;
const STORY_ORDER = STORY_CHAPTERS.flatMap(({ missionIds }) => [...missionIds]);
const AWAY = { x: 0, y: 0, z: 200 };

/** The story of the hamlet, without the hamlet: people and things, and a player who is told where to be. */
function telling(progress = new ProgressSystem()) {
  const events: StoryEvent[] = [];
  const said = new Set<string>();
  const hush = new Hush();
  hush.blind = true;
  const story = new StorySystem(
    progress,
    NEIGHBORHOOD_STORY,
    { onEvent: (event) => events.push(event) },
    hush,
    homeward,
  );
  const pass = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) story.update(DT, AWAY);
  };
  const hear = (id: SpeakerId): string => {
    expect(story.talkTo(id), id).toBe(true);
    const [first] = [story.dialogue?.line ?? ''];
    while (story.dialogue) {
      said.add(story.dialogue.line);
      story.advance();
    }
    // What the talk has set flying comes down before anybody can pick it up.
    story.update(STORY_CONFIG.arrivalTime + DT, AWAY);
    return first;
  };
  /** Has a word with everybody who has nothing new to say. */
  const chat = (): void => {
    for (const { placement } of story.villagers)
      if (!story.hasNews(placement.id)) hear(placement.id);
  };
  const openMission = (): string | undefined =>
    STORY_ORDER.find((id) => progress.isOpen(id) && !progress.isDone(id));
  /** In the evening everybody is at home, and is called to the door. */
  const call = (): void => {
    // Nothing that has happened keeps the village up any more.
    pass(FESTIVAL.lingers + DT);
    progress.clock.restore({ day: progress.clock.day, time: DAY_BEGINS.night - 1 });
    pass(DT);
    chat();
  };
  /** In the evening of a fair some of them are met there instead. */
  const goOut = (): void => {
    story.fairTime = FAIR_HOURS.parade[0];
    pass(DT);
    chat();
    story.fairTime = null;
    pass(DT);
  };
  /** Everybody has gone to bed, and is asked how they do all the same. */
  const knock = (): void => {
    hush.asleep = true;
    pass(DT);
    chat();
    hush.asleep = false;
    pass(DT);
  };
  /** Morning comes, and somebody is up to see it. */
  const sleep = (): void => {
    progress.clock.restore({ day: progress.clock.day + 1, time: 0 });
    pass(DT);
  };
  /** Does what a mission of the story asks for next, where the compass says it can be done. */
  const work = (id: string): void => {
    // Part Two begins on another day: nobody has time for old photographs at dinner.
    if (id === 'story-photo') sleep();
    const goal = DEFINITIONS.find((mission) => mission.id === id)?.goal;
    if (goal?.kind === 'challenge') progress.recordChallenge(goal.challenge, 100);
    else if (goal?.kind === 'lessons') for (const lesson of goal.lessons) progress.learn(lesson);
    else if (goal?.kind === 'keepsakes')
      for (const { id: found } of NEIGHBORHOOD_FINDS.keepsakes.slice(0, goal.count))
        progress.collect(found);
    else if (goal?.kind === 'flags') {
      const next = goal.flags.find((flag) => story.spotOf(flag) !== null);
      if (next === undefined) throw new Error(`${id} leads nowhere`);
      const spot = story.spotOf(next) ?? AWAY;
      const somebody = story.villagers.find(({ placement }) => placement === spot);
      if (somebody) hear(somebody.placement.id);
      else {
        const lies = NEIGHBORHOOD_STORY.things.find(({ flag }) => flag === next);
        story.update(DT, { x: spot.x, y: lies?.y ?? 0, z: spot.z });
      }
      expect(progress.hasFlag(next), next).toBe(true);
    }
  };
  const evenings = { call, goOut, knock, sleep };
  return { progress, story, events, said, pass, hear, chat, ...evenings, openMission, work };
}

describe('the whole story', () => {
  it('can be told from beginning to end by doing what the missions say, in their order', () => {
    const { progress, events, said, hear, chat, openMission, work, ...evenings } = telling();
    const { call, goOut, knock, sleep } = evenings;
    const dark = (): void => {
      progress.clock.restore({ day: progress.clock.day, time: DAY_BEGINS.night - DT });
      progress.clock.step(DT * 2);
    };
    const order: string[] = [];
    chat();
    for (let id = openMission(); id !== undefined; id = openMission()) {
      if (order.at(-1) !== id) order.push(id);
      expect(order.length).toBeLessThan(60);
      // The favours beside the story, on the evening of Part One: the ferryman's snack, and the bell.
      if (id === 'story-photo' && !progress.hasFlag('snack-taken')) {
        dark();
        chat();
        hear('ba-sau');
        chat();
        hear('ong-lai');
        chat();
        progress.recordChallenge('bell-ride', 100);
        chat();
      }
      // At home: what one's mother says by day, and what in the dark.
      if (!progress.hasFlag('met-mother')) {
        hear('mother');
        hear('father');
        chat();
        dark();
        chat();
        progress.clock.restore({ day: 1, time: 0 });
      }
      if (id === 'story-missing' || id === 'story-lamps') dark();
      // Whoever asks bác Tư first is sent on to the others.
      if (id === 'story-clues' && !progress.hasFlag('clue-shop')) hear('bac-tu');
      else work(id);
      chat();
    }
    sleep();
    call();
    goOut();
    knock();
    sleep();
    chat();
    expect(order).toEqual(STORY_ORDER);
    expect(progress.getSnapshot().story.map(({ state }) => state)).toEqual(
      STORY_CHAPTERS.map(() => 'completed'),
    );
    expect(events).toEqual(['wind', 'gust', 'bark', 'dinner', 'festival']);
    // By now every line there is has been heard: nothing was written that nobody ever says.
    const written = DIALOGUES.flatMap(({ id, lines }) =>
      lines.map((_, index) => lineId(id, index)),
    );
    expect(written.filter((line) => !said.has(line))).toEqual([]);
    expect(STORY_FLAGS.filter((flag) => !progress.hasFlag(flag))).toEqual([]);
  });

  it('wants an evening from the last page on, and is done with it in the morning', () => {
    const { storage } = createFakeStorage();
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    const { story, pass, sleep, openMission, work } = telling(progress);
    while (openMission() !== 'story-missing') work(openMission() ?? '');
    pass(20);
    expect([story.hold, story.restless, story.pinned]).toEqual([0, false, false]);
    work('story-missing');
    expect([story.hold, story.restless]).toEqual([EVENING.dusk, true]);
    // Whoever comes back in the middle of the chapter comes back to the evening.
    const back = () =>
      new StorySystem(new ProgressSystem({ store: new SaveStore(storage) }), NEIGHBORHOOD_STORY);
    expect(back().hold).toBe(EVENING.dusk);

    // By then the sun is low: the clock hurries there as soon as the page is missed.
    progress.clock.restore({ day: 1, time: DAY_CONFIG.held[1] });
    for (let id = openMission() ?? ''; id !== 'story-photo'; id = openMission() ?? '') work(id);
    expect([story.hold, story.restless, story.pinned]).toEqual([EVENING.dusk, false, true]);
    pass(30);
    expect(story.hold).toBe(EVENING.dusk);
    // Whoever comes back after the ending finds the evening go on by itself; the list stays.
    expect([back().hold, back().pinned]).toEqual([0, true]);
    pass(EVENING.lingers - 30);
    expect([story.hold, story.hasNews('na')]).toEqual([0, false]);
    // The sun comes up, and with it the next part begins.
    sleep();
    expect(progress.hasFlag('morning-after-list')).toBe(true);
    expect([story.hold, story.hasNews('na')]).toEqual([0, true]);
    story.restart();
    expect(story.hold).toBe(0);
  });

  it('shows the paw prints and the chalk arrows only while somebody follows them', () => {
    const { story, openMission, work } = telling();
    const shown = (): string[] =>
      story.things.filter((thing) => thing.shown).map(({ placement }) => placement.flag);
    while (openMission() !== 'story-plan') work(openMission() ?? '');
    expect([story.trailShown, shown()]).toEqual([false, []]);
    work('story-plan');
    expect(story.trailShown).toBe(true);
    expect(shown()).toEqual(['shortcut-yard', 'shortcut-house', 'den-found']);
    work('story-den');
    expect(story.trailShown).toBe(false);
    expect(shown()).toEqual(['shortcut-yard', 'shortcut-house']);
  });

  it('has the last page fall before it can be picked up, also by whoever stands below', () => {
    const { progress, story, openMission, work } = telling();
    while (openMission() !== 'story-last-page') work(openMission() ?? '');
    const { x, z } =
      story.things.find((thing) => thing.placement.flag === 'last-page-found')?.placement ?? AWAY;
    const below = { x, y: 0, z };
    story.talkTo('ti');
    story.skip();
    expect(progress.hasFlag('page-fell')).toBe(true);
    for (let i = 0; i < Math.floor(STORY_CONFIG.arrivalTime / DT) - 1; i += 1)
      story.update(DT, below);
    expect(progress.hasFlag('last-page-found')).toBe(false);
    for (let i = 0; i < 3; i += 1) story.update(DT, below);
    expect(progress.hasFlag('last-page-found')).toBe(true);
  });

  it('has Mực let the player pass as long as the way leads past it, and no other dog', () => {
    const { story, openMission, work } = telling();
    const atEase: string[] = [];
    for (let id = openMission(); id !== undefined; id = openMission()) {
      if (story.isAtEase('muc')) atEase.push(id);
      for (const other of ['vang', 'u', 'bong']) expect(story.isAtEase(other)).toBe(false);
      work(id);
    }
    expect([...new Set(atEase)]).toEqual([
      'story-shortcuts',
      'story-den',
      'story-keepsakes',
      'story-run',
      'story-key',
    ]);
  });
});

describe('where the story plays', () => {
  const walk = roam(world, PLAYER_CONFIG.stepHeight);
  const { villagers, things, trail } = NEIGHBORHOOD_STORY;

  it('has everybody there once, and everything', () => {
    expect(villagers.map(({ id }) => id).sort()).toEqual([...SPEAKER_IDS].sort());
    expect(new Set(things.map(({ flag }) => flag)).size).toBe(things.length);
  });

  it.each(things)('$flag lies in the open and can be walked to', ({ x, y = 0, z }) => {
    expect(world.isCircleFree(x, z, radius, y + 0.1, y + height)).toBe(true);
    expect(world.groundHeight(x, z, radius, y + 0.3)).toBeCloseTo(y, 1);
    expect(walk.reaches(x, z, y)).toBe(true);
  });

  it.each(villagers)('$id can be walked up to, from more than one side of the crowd', (person) => {
    const { x, y = 0, z } = person;
    const around = walk.spots.filter(
      (spot) =>
        Math.abs(spot.y - y) < 1 &&
        Math.hypot(spot.x - x, spot.z - z) < STORY_CONFIG.talkRange - 0.3,
    );
    expect(around.length).toBeGreaterThan(5);
    // Nobody stands where a dog lives.
    for (const dog of NEIGHBORHOOD_DOGS)
      expect(Math.hypot(dog.x - x, dog.z - z)).toBeGreaterThan(dog.profile.detectionRadius);
  });

  it('leads along the paw prints to the stash, in steps that can be followed by eye', () => {
    const stash = things.find(({ flag }) => flag === 'den-found') ?? AWAY;
    const way = [...trail, stash];
    for (const [index, to] of way.entries()) {
      const from = way[index - 1];
      expect(walk.reaches(to.x, to.z)).toBe(true);
      if (!from) continue;
      expect(world.isSegmentClear(from.x, from.z, to.x, to.z, 0.2, 0.1, height)).toBe(true);
      expect(Math.hypot(to.x - from.x, to.z - from.z)).toBeLessThan(7);
    }
  });

  it('lets the ball be fetched without coming near Ú: along the road, as cô Hạnh says', () => {
    const ball = things.find(({ flag }) => flag === 'ball-found') ?? AWAY;
    const home = NEIGHBORHOOD_DOGS.find(({ profile }) => profile.id === 'u') ?? AWAY;
    const keep = DOG_PROFILES.u.detectionRadius;
    expect(Math.hypot(ball.x - home.x, ball.z - home.z)).toBeGreaterThan(keep + 2);
    // Over the road, where no dog goes, there is a way to it.
    const far = walk.spots.filter(
      (spot) => spot.y === 0 && Math.hypot(spot.x - home.x, spot.z - home.z) > keep + 1,
    );
    const key = (x: number, z: number): string =>
      `${String(Math.round(x / 0.4))}|${String(Math.round(z / 0.4))}`;
    const open = new Map(far.map((spot) => [key(spot.x, spot.z), spot]));
    const queue = [...open.values()].filter(({ z }) => z > NEIGHBORHOOD_SAFE_ZONE.minZ);
    const seen = new Set(queue.map(({ x, z }) => key(x, z)));
    for (const { x, z } of queue) {
      for (const [dx, dz] of [
        [0.4, 0],
        [-0.4, 0],
        [0, 0.4],
        [0, -0.4],
      ] as const) {
        const at = key(x + dx, z + dz);
        const next = open.get(at);
        if (!next || seen.has(at)) continue;
        seen.add(at);
        queue.push(next);
      }
    }
    expect(queue.some(({ x, z }) => Math.hypot(ball.x - x, ball.z - z) < 0.6)).toBe(true);
  });
});

describe('Chapters 2 to 5 in the hamlet', () => {
  /** The three parts of the world, each with the way out of it onto the dike road. */
  const PARTS = [
    { holds: (x: number) => x < -30, gate: { x: -61, z: -2.4 } },
    { holds: (x: number) => Math.abs(x) <= 30, gate: { x: 0, z: -2.4 } },
    { holds: (x: number) => x > 30, gate: { x: 65, z: -2.4 } },
  ];
  const partOf = (x: number) => PARTS.find(({ holds }) => holds(x));

  it('are played to the end on foot, from the friends to the postcard', () => {
    const progress = new ProgressSystem();
    for (const lesson of LESSON_IDS) progress.learn(lesson);
    for (const flag of ['met-friends', 'page-found', 'page-returned', 'met-bac-tu'] as const)
      progress.mark(flag);
    const game = playHamlet(nav, progress);
    const { scene, hud, info, read, step, run, goTo, until } = game;
    const onRoad = (z: number): boolean => z > 0;
    /** Out onto the road, along it and in again, if the way leads to another part of the world. */
    const travel = (x: number, z: number, reach = 0.5): void => {
      // The yard across the road has a gate of its own.
      const isInYard = (atZ: number): boolean => atZ > PRECINCT.north;
      if (isInYard(read('z')) !== isInYard(z)) {
        const [inside, outside] = [YARD_GATE.z + 1.6, 6];
        if (isInYard(z)) travel(YARD_GATE.x, outside, 0.6);
        for (const stop of isInYard(z) ? [inside] : [inside, outside])
          goTo(YARD_GATE.x, stop, true, 0.6);
      }
      const [from, to] = [partOf(read('x')), partOf(x)];
      if (isInYard(z)) goTo(x, z, true, reach, 60);
      else if (from !== to || onRoad(z) !== onRoad(read('z'))) {
        if (!onRoad(read('z')) && from) {
          goTo(from.gate.x, from.gate.z, true, 0.6);
          goTo(from.gate.x, 4, true, 0.8);
        }
        if (to) goTo(to.gate.x, 5.4, true, 1, 60);
        if (!onRoad(z) && to) goTo(to.gate.x, to.gate.z, true, 0.6);
      }
      goTo(x, z, true, reach, 60);
    };
    const thing = (flag: string) => {
      const found = NEIGHBORHOOD_STORY.things.find((placement) => placement.flag === flag);
      if (!found) throw new Error(`Nothing called ${flag}`);
      return found;
    };
    const fetch = (flag: string): void => {
      const { x, z } = thing(flag);
      travel(x, z);
      const isFound = (): boolean => String(info()['progress.story']).split(',').includes(flag);
      until(`${flag} is found`, isFound, STORY_CONFIG.arrivalTime + 0.2);
    };
    /** Goes up to somebody from the side they look to, and hears them out. */
    const speakTo = (id: SpeakerId, first: string): void => {
      const person = NEIGHBORHOOD_STORY.villagers.find((villager) => villager.id === id);
      if (!person) throw new Error(`Nobody called ${id}`);
      const spot = {
        x: person.x - Math.sin(person.facing) * 1.7,
        z: person.z - Math.cos(person.facing) * 1.7,
      };
      travel(spot.x, spot.z, 0.45);
      until(`${id} can be spoken to`, () => hud().prompt?.action === 'talk', 5);
      step({ interactPressed: true });
      expect(hud().dialogue?.line, id).toBe(first);
      step({ skipPressed: true });
      run(STORY_CONFIG.talkPause + 0.1);
    };
    /** From marker to marker until the game is over, one way or the other. */
    const runAlong = (): void => {
      for (let i = 0; i < 60 / DT && hud().result === null; i += 1)
        game.stepTo(read('markers.nextX'), read('markers.nextZ'));
    };
    const objective = () => progress.getSnapshot().objective?.mission;

    // Chapter 2: Na's shortcuts, Mực's stash, three keepsakes, and the run.
    expect(objective()).toBe('story-plan');
    speakTo('na', 'shortcuts-1');
    fetch('shortcut-yard');
    fetch('den-found');
    fetch('shortcut-house');
    for (const id of ['marbles', 'spinning-top', 'star-lantern'] as const) {
      const { x, z } = NEIGHBORHOOD_FINDS.keepsakes.find((find) => find.id === id) ?? AWAY;
      travel(x, z);
    }
    expect(objective()).toBe('story-run');
    travel(-1.3, -20.6);
    until('the run is offered', () => hud().prompt?.action === 'run', 5);
    step({ interactPressed: true });
    expect(hud().encounter).toMatchObject({ kind: 'run', run: 'shortcut-run', collected: 0 });
    runAlong();
    expect(hud().result).toMatchObject({ outcome: 'run-complete', run: 'shortcut-run' });
    expect(hud().result?.points).toBeGreaterThan(150);
    // All of it past Mực's bed, and Mực did not mind; nor did any other dog have to run.
    expect([...game.ran]).toEqual([]);

    // Chapter 3: Tí's dare, and a round of the football field with Bông.
    expect(objective()).toBe('story-dare');
    speakTo('ti', 'dare-1');
    travel(-61, -8.2);
    for (let i = 0; i < 40 / DT && info().encounter !== 'pursuit'; i += 1)
      game.stepTo(read('bong.x'), read('bong.z'), false);
    runAlong();
    expect(hud().result).toMatchObject({ outcome: 'pursuit-complete', dog: 'Bông' });
    expect(objective()).toBe('story-race-told');
    speakTo('ti', 'race-done-1');

    // Chapter 4: the parcel, the gust, the hats and the ball.
    speakTo('bac-tu', 'parcel-1');
    expect(objective()).toBe('story-deliver');
    speakTo('co-hanh', 'delivery-1');
    for (const flag of ['hat-tree', 'hat-urn', 'hat-steps', 'ball-found']) fetch(flag);
    expect(objective()).toBe('story-yard-calm');
    speakTo('co-hanh', 'calm-1');

    // Chapter 5: the last page, before dinner time.
    speakTo('na', 'missing-1');
    speakTo('co-hanh', 'clue-yard-1');
    speakTo('chu-bay', 'clue-repair-1');
    speakTo('bac-tu', 'clue-shop-1');
    expect(objective()).toBe('story-last-page');
    speakTo('ti', 'backpack-1');
    fetch('last-page-found');
    speakTo('ti', 'reunion-1');
    expect(objective()).toBe('story-ending');
    speakTo('bac-tu', 'ending-1');

    // The postcard is handed over with the last word, and put away again.
    expect(hud()).toMatchObject({ notice: 'postcard', prompt: { action: 'close' } });
    run(STORY_CONFIG.talkPause);
    step({ interactPressed: true });
    expect(hud().notice).toBeNull();
    expect(info()['day.dusk']).toBe(1);
    const partOne = progress.getSnapshot().story.slice(0, 7);
    expect(partOne.map(({ id }) => id).at(-1)).toBe('epilogue');
    expect(partOne.every(({ state }) => state === 'completed')).toBe(true);
    expect(progress.wear('evening')).toBe(true);
    // Nobody was frightened for it, on purpose or by accident: Bông is the one that likes to run.
    expect([...game.ran]).toEqual(['bong']);
    // And the hamlet stays open: another day will come, and with it an old photograph.
    expect(objective()).toBe('story-photo');
    scene.dispose();
  }, 300_000);
});
