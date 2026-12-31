import { InstancedMesh, Matrix4, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { NAME_LENGTH } from '../../shared/roomCode';
import { DIALOGUE_LINES, DIALOGUES, lineId, type StoryDialogue } from '../../src/data/dialogues';
import { DOG_PROFILES } from '../../src/data/dogs';
import { FIGURE_LOOKS } from '../../src/data/figureLooks';
import { MISSIONS } from '../../src/data/missions';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import {
  EVENING,
  FESTIVAL,
  SPEAKER_IDS,
  SPEAKER_LOOKS,
  STORY_CHAPTERS,
  STORY_CONFIG,
  STORY_THINGS,
  type StoryChapter,
  type StoryEvent,
} from '../../src/data/story';
import { STORY_FLAGS } from '../../src/data/storyFlags';
import { createToneRamp } from '../../src/game/entities/celShading';
import { StoryView } from '../../src/game/entities/Story/StoryView';
import { Villager, VILLAGER_SOLID } from '../../src/game/entities/Villager/Villager';
import type { GameplayHud } from '../../src/game/GameplayHud';
import { Route } from '../../src/game/navigation/Route';
import { SaveStore } from '../../src/game/save/SaveStore';
import { HudReporter } from '../../src/game/systems/HudReporter';
import type { Point3 } from '../../src/game/physics/CollisionWorld';
import { InteractionSystem, type People } from '../../src/game/systems/InteractionSystem';
import { NewsFeed } from '../../src/game/systems/NewsFeed';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { NO_STORY, StorySystem, type AreaStory } from '../../src/game/systems/StorySystem';
import { FACING } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_DOGS } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_SAFE_ZONE } from '../../src/game/world/neighborhood/neighborhoodPlay';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { strings } from '../../src/ui/strings';
import { DT, NOWHERE, setupField, VANG_HOME } from './encounterField';
import { createFakeStorage } from './fakeStorage';
import { playHamlet } from './hamletPlay';
import { createNeighborhoodNav } from './neighborhoodMap';

/** As long as the name of a player can be. */
const LONGEST = 'M'.repeat(NAME_LENGTH);
const LINES = new Map(DIALOGUE_LINES.map((line) => [line.id, line]));
const TALKS: readonly StoryDialogue[] = DIALOGUES;
const CHAPTERS: readonly StoryChapter[] = STORY_CHAPTERS;
const text = strings.story;

/** The lines of a talk, in the order they are spoken. */
function linesOf(talk: StoryDialogue): string[] {
  const ids: string[] = [];
  for (
    let id: string | undefined = lineId(talk.id, 0);
    id !== undefined;
    id = LINES.get(id)?.nextId
  ) {
    if (ids.includes(id)) throw new Error(`${talk.id} goes round in a circle at ${id}`);
    ids.push(id);
  }
  return ids;
}

describe('the story as data', () => {
  it('has words for every line, short enough for a phone held sideways', () => {
    expect(LINES.size).toBe(DIALOGUE_LINES.length);
    for (const { id, speakerId, textKey } of DIALOGUE_LINES) {
      expect(SPEAKER_IDS, id).toContain(speakerId);
      const words = text.lines[textKey];
      expect(words?.length, textKey).toBeGreaterThan(10);
      expect(words?.replace('{name}', LONGEST).length, textKey).toBeLessThanOrEqual(120);
    }
    // And no words that nobody says.
    expect(Object.keys(text.lines).sort()).toEqual(
      DIALOGUE_LINES.map((line) => line.textKey).sort(),
    );
  });

  it('has every talk begin and end, each line spoken in exactly one of them', () => {
    const spoken = TALKS.flatMap(linesOf);
    expect([...spoken].sort()).toEqual([...LINES.keys()].sort());
    for (const talk of TALKS) {
      expect(
        linesOf(talk).every((id) => LINES.has(id)),
        talk.id,
      ).toBe(true);
      for (const flag of talk.grants ?? []) expect(STORY_FLAGS, talk.id).toContain(flag);
      // Whoever can be asked for a talk is somebody who speaks.
      for (const speaker of talk.by) expect(SPEAKER_IDS, talk.id).toContain(speaker);
      // A talk is a few lines, not a lecture.
      expect(linesOf(talk).length, talk.id).toBeLessThanOrEqual(6);
    }
  });

  it('settles everything that a mission of the story waits for in some talk, or on the way', () => {
    const said = TALKS.flatMap(({ grants = [] }) => grants);
    // What lies about is reached, and an evening is slept on; nothing is settled twice.
    const reached = STORY_THINGS.map(({ flag }) => flag);
    const slept = [EVENING.over, FESTIVAL.over];
    expect([...said, ...reached, ...slept].sort()).toEqual([...STORY_FLAGS].sort());
  });

  it('has two parts to play, each chapter with a title and what it is about', () => {
    expect(CHAPTERS.map(({ id }) => id)).toEqual([
      'prologue',
      'chapter-1',
      'chapter-2',
      'chapter-3',
      'chapter-4',
      'chapter-5',
      'epilogue',
      'chapter-6',
      'chapter-7',
      'chapter-8',
      'chapter-9',
      'chapter-10',
      'epilogue-2',
    ]);
    const missions = MISSIONS.map(({ id }) => id as string);
    for (const chapter of CHAPTERS) {
      const copy = text.chapters[chapter.id as keyof typeof text.chapters];
      expect(copy.title.length, chapter.id).toBeGreaterThan(5);
      expect(copy.summary.length, chapter.id).toBeGreaterThan(10);
      for (const mission of chapter.missionIds) {
        expect(missions, chapter.id).toContain(mission);
        expect(strings.progress.missions[mission].title.length).toBeGreaterThan(3);
      }
      expect(chapter.missionIds.length, chapter.id).toBeGreaterThan(0);
      for (const next of chapter.unlocks) expect(CHAPTERS.map(({ id }) => id)).toContain(next);
    }
    // The missions of the story come in the order of its chapters.
    const order = CHAPTERS.flatMap(({ missionIds }) =>
      missionIds.map((id) => missions.indexOf(id)),
    );
    expect(order.slice(1)).toEqual(order.slice(1).sort((a, b) => a - b));
  });

  it('gives everybody who speaks a name, a look and something of their own to say', () => {
    for (const id of SPEAKER_IDS) {
      expect(text.speakers[id].length).toBeGreaterThan(1);
      expect(FIGURE_LOOKS[SPEAKER_LOOKS[id]]).toBeDefined();
      expect(DIALOGUE_LINES.some(({ speakerId }) => speakerId === id)).toBe(true);
    }
    // With the four dogs, each with a profile of its own, that is seven characters.
    expect(SPEAKER_IDS.length + Object.keys(DOG_PROFILES).length).toBeGreaterThanOrEqual(4);
  });

  it('introduces the friends, the list and the hour to be home in its first talk', () => {
    const [first] = TALKS;
    if (!first) throw new Error('Nobody says anything');
    const intro = linesOf(first);
    const speakers = new Set(intro.map((id) => LINES.get(id)?.speakerId));
    expect([...speakers].sort()).toEqual(['na', 'ti']);
    const words = intro.map((id) => text.lines[id] ?? '').join(' ');
    expect(words).toContain('Xóm Mình Có Gì Vui?');
    expect(words).toContain('giờ cơm');
    expect(words).toContain('Vàng');
  });
});

const TI = { id: 'ti', x: 0, z: 0, facing: 0, solid: true } as const;
const NA = { id: 'na', x: 1.2, z: 0, facing: 0, solid: true } as const;
const BAC_TU = { id: 'bac-tu', x: 20, z: 0, facing: FACING.west, solid: false } as const;
const PAGE = { flag: 'page-found', x: -8, z: 0 } as const;
const STAGE: AreaStory = { ...NO_STORY, villagers: [TI, NA, BAC_TU], things: [PAGE] };
/** Far from everybody on the stage. */
const AWAY = { x: 0, y: 0, z: 40 };

/** The flags of whatever lies about to be found now. */
const lying = ({ things }: StorySystem): string[] =>
  things.filter(({ shown }) => shown).map(({ placement }) => placement.flag);

function telling(stage: AreaStory = STAGE) {
  const progress = new ProgressSystem();
  const events: StoryEvent[] = [];
  const greetings: string[] = [];
  const story = new StorySystem(progress, stage, {
    onEvent: (event) => events.push(event),
    onGreeting: (id) => greetings.push(id),
  });
  /** Hears a talk out; returns the lines that were said. */
  const hear = (id: (typeof SPEAKER_IDS)[number]): string[] => {
    const said: string[] = [];
    expect(story.talkTo(id)).toBe(true);
    for (let i = 0; i < 20 && story.dialogue; i += 1) {
      said.push(story.dialogue.line);
      story.advance();
    }
    // A breath, and the next talk can begin.
    story.update(STORY_CONFIG.talkPause + DT, AWAY);
    return said;
  };
  return { progress, story, events, greetings, hear };
}

describe('telling the story', () => {
  it('has the friends tell of the list, line by line, until the wind takes a page', () => {
    const { progress, story, events } = telling();
    expect([story.active, story.dialogue, story.ready]).toEqual([false, null, true]);
    expect(lying(story)).toEqual([]);
    expect(story.talkTo('ti')).toBe(true);
    expect(story.active).toBe(true);
    expect(story.dialogue).toEqual({
      speaker: 'ti',
      line: 'intro-1',
      emotion: 'happy',
      last: false,
    });
    const first = story.dialogue;
    // The same line is the same object: nothing to tell the HUD.
    expect(story.dialogue).toBe(first);
    story.advance();
    expect(story.dialogue).toMatchObject({ speaker: 'na', line: 'intro-2' });
    for (let i = 0; i < 4; i += 1) story.advance();
    expect(story.dialogue).toMatchObject({ line: 'intro-6', last: true });
    expect(progress.hasFlag('met-friends')).toBe(false);
    expect(events).toEqual([]);
    story.advance();
    expect([story.active, story.dialogue]).toEqual([false, null]);
    expect(progress.hasFlag('met-friends')).toBe(true);
    expect(events).toEqual(['wind']);
    expect(lying(story)).toEqual(['page-found']);
    expect(story.spotOf('page-found')).toEqual(PAGE);
    // Going on when nobody speaks does nothing.
    story.advance();
    story.skip();
    expect(events).toEqual(['wind']);
  });

  it('loses nothing of the story to whoever skips a talk', () => {
    const { progress, story, events } = telling();
    story.talkTo('na');
    expect(story.dialogue?.line).toBe('intro-1');
    story.skip();
    expect(story.active).toBe(false);
    expect(progress.hasFlag('met-friends')).toBe(true);
    expect(events).toEqual(['wind']);
    expect(missionOf(progress, 'story-meet-friends')).toBe('completed');
  });

  it('settles nothing when a talk is broken off, and tells it again from the start', () => {
    const { progress, story, events } = telling();
    story.talkTo('ti');
    story.advance();
    story.advance();
    story.abort();
    expect([story.active, story.dialogue, story.ready]).toEqual([false, null, true]);
    expect(progress.hasFlag('met-friends')).toBe(false);
    expect(events).toEqual([]);
    expect(story.talkTo('ti')).toBe(true);
    expect(story.dialogue?.line).toBe('intro-1');
  });

  it('holds one talk at a time, and takes a breath before the next', () => {
    const { story } = telling();
    expect(story.talkTo('ti')).toBe(true);
    expect(story.talkTo('bac-tu')).toBe(false);
    expect(story.dialogue?.speaker).toBe('ti');
    story.skip();
    // A second tap on "done" is not a new hello.
    expect(story.ready).toBe(false);
    expect(story.talkTo('ti')).toBe(false);
    story.update(STORY_CONFIG.talkPause / 2, AWAY);
    expect(story.ready).toBe(false);
    story.update(STORY_CONFIG.talkPause / 2 + DT, AWAY);
    expect(story.ready).toBe(true);
    expect(story.talkTo('ti')).toBe(true);
  });

  it('has everybody say what fits how far the story has got', () => {
    const { progress, story, hear } = telling();
    const news = (): string[] => SPEAKER_IDS.filter((id) => story.hasNews(id));
    expect(news()).toEqual(['ti', 'na', 'bac-tu']);
    expect(hear('na')).toEqual(['intro-1', 'intro-2', 'intro-3', 'intro-4', 'intro-5', 'intro-6']);
    // The friends wait for the page: nothing new, but a reminder of where it went.
    expect(news()).toEqual(['bac-tu']);
    expect(hear('ti')).toEqual(['ti-waiting-1']);
    expect(hear('na')).toEqual(['na-waiting-1']);
    expect(progress.hasFlag('page-returned')).toBe(false);

    expect(hear('bac-tu')).toEqual(['bac-tu-hello-1', 'bac-tu-hello-2', 'bac-tu-hello-3']);
    expect(progress.hasFlag('met-bac-tu')).toBe(true);
    expect(hear('bac-tu')).toEqual(['bac-tu-again-1']);
    expect(news()).toEqual([]);

    progress.mark('page-found');
    expect(news()).toEqual(['ti', 'na']);
    expect(hear('ti')).toEqual(['page-back-1', 'page-back-2', 'page-back-3']);
    expect(progress.hasFlag('page-returned')).toBe(true);
    // Tí just chats; Na has a plan, and that begins the next chapter.
    expect(news()).toEqual(['na']);
    expect(hear('ti')).toEqual(['ti-chatter-1']);
    expect(hear('na')).toEqual(['shortcuts-1', 'shortcuts-2', 'shortcuts-3']);
    expect(hear('na')).toEqual(['na-shortcuts-1']);
    expect(
      progress
        .getSnapshot()
        .story.slice(0, 2)
        .map(({ done }) => done),
    ).toEqual([1, 3]);
  });

  it('lets the page be picked up by walking over it, once it has been blown away', () => {
    const { progress, story, hear } = telling();
    const [reach, { x, z }] = [STORY_CONFIG.pickupRadius, PAGE];
    // Before the wind there is no page, wherever the player walks.
    story.update(DT, { x, y: 0, z });
    expect(progress.hasFlag('page-found')).toBe(false);
    hear('ti');
    expect(lying(story)).toEqual(['page-found']);
    story.update(DT, { x: x + reach + 0.1, y: 0, z });
    expect(progress.hasFlag('page-found')).toBe(false);
    // Nobody snatches it in a leap over it, or while listening to somebody.
    story.update(DT, { x, y: 1.1, z });
    story.talkTo('bac-tu');
    story.update(DT, { x, y: 0, z });
    expect(progress.hasFlag('page-found')).toBe(false);
    story.skip();
    story.update(DT, { x: x + reach - 0.1, y: 0, z });
    expect(progress.hasFlag('page-found')).toBe(true);
    expect(lying(story)).toEqual([]);
    expect(story.spotOf('page-found')).toBeNull();
    expect(missionOf(progress, 'story-find-page')).toBe('completed');
  });

  it('has no page to find where the story does not reach', () => {
    const { progress, story, hear } = telling({ ...NO_STORY, villagers: [TI] });
    hear('ti');
    expect(story.spotOf('page-found')).toBeNull();
    story.update(DT, AWAY);
    expect(progress.hasFlag('page-found')).toBe(false);
    expect(new StorySystem(progress, NO_STORY).villagers).toEqual([]);
  });

  it('says who notices the player coming, and who is spoken to', () => {
    const { story, greetings } = telling();
    story.update(DT, AWAY);
    expect(greetings).toEqual([]);
    const near = { x: 0.6, y: 0, z: 2 };
    for (let i = 0; i < 90; i += 1) story.update(DT, near);
    expect(greetings.toSorted()).toEqual(['na', 'ti']);
    story.talkTo('na');
    expect(greetings.slice(2)).toEqual(['na']);
  });

  it('has them turn round to whoever waves, and wave back once they face them', () => {
    const { story, greetings } = telling();
    const ti = story.villagers.find(({ placement }) => placement.id === 'ti');
    if (!ti) throw new Error('Tí is not here');
    const { x, z, facing } = ti.placement;
    // Behind his back, and farther off than he looks up by himself.
    const behind = { x: x + Math.sin(facing) * 7, y: 0, z: z + Math.cos(facing) * 7 };
    for (let i = 0; i < 60; i += 1) story.update(DT, behind);
    expect(greetings).not.toContain('ti');
    story.hail(behind.x, behind.z);
    story.update(DT, behind);
    expect(greetings).not.toContain('ti');
    for (let i = 0; i < 1.5 / DT; i += 1) story.update(DT, behind);
    expect(greetings.filter((id) => id === 'ti')).toHaveLength(1);
    expect(Math.cos(ti.facing - facing)).toBeLessThan(-0.95);
    for (let i = 0; i < 5 / DT; i += 1) story.update(DT, behind);
    expect(Math.cos(ti.facing - facing)).toBeCloseTo(1, 3);
    story.hail(x + 20, z);
    for (let i = 0; i < 2 / DT; i += 1) story.update(DT, behind);
    expect(greetings.filter((id) => id === 'ti')).toHaveLength(1);
  });

  it('describes itself for the debug panel, and starts over on a restart', () => {
    const { story } = telling();
    const info: Record<string, number | string | boolean> = {};
    story.describe(info);
    expect(info).toEqual({
      dialogue: '',
      'story.hold': 0,
      'story.festive': false,
      'story.asleep': '',
      'story.home': '',
      'story.fair': '',
      'story.walking': '',
      'story.umbrellas': '',
      'story.things': '',
      'story.news': 'ti,na,bac-tu',
      'story.roused': '',
    });
    story.talkTo('ti');
    story.describe(info);
    expect(info.dialogue).toBe('intro-1');
    story.skip();
    story.talkTo('bac-tu');
    story.restart();
    story.describe(info);
    expect(info).toMatchObject({
      dialogue: '',
      'story.things': 'page-found',
      'story.news': 'bac-tu',
    });
    expect(story.ready).toBe(true);
  });
});

function missionOf(progress: ProgressSystem, id: string): string | undefined {
  return progress.getSnapshot().missions.find((mission) => mission.id === id)?.state;
}

describe('what the story puts into the world', () => {
  it('shows a bubble over whoever has news, the page while it is lost, and the sheets for a moment', () => {
    const progress = new ProgressSystem();
    const shopkeeper = { ...BAC_TU, sign: { x: 19, y: 2.1, z: 0 } };
    const story = new StorySystem(progress, { ...STAGE, villagers: [TI, NA, shopkeeper] });
    const tones = createToneRamp();
    const view = new StoryView(story, tones);
    const part = (name: string): Object3D => {
      const found = view.object.getObjectByName(name);
      if (!found) throw new Error(`No ${name}`);
      return found;
    };
    const [signs, page, sheets] = [
      part('story-signs'),
      part('story-page-found'),
      part('story-sheets'),
    ];
    if (!(signs instanceof InstancedMesh)) throw new Error('The bubbles are not instanced');
    const bubbles = signs as InstancedMesh;
    const matrix = new Matrix4();
    /** Where the bubble of the `index`-th person is, and whether it has any size. */
    const bubble = (index: number): { at: Vector3; shown: boolean } => {
      bubbles.getMatrixAt(index, matrix);
      const at = new Vector3().setFromMatrixPosition(matrix);
      return { at, shown: new Vector3().setFromMatrixScale(matrix).x > 0.5 };
    };

    view.update(0, 0);
    expect([signs.visible, page.visible, sheets.visible]).toEqual([true, false, false]);
    expect([0, 1, 2].map((index) => bubble(index).shown)).toEqual([true, true, true]);
    // Over a head, or where the placement says: under the awning, not inside the shop's roof.
    expect(bubble(0).at.x).toBe(TI.x);
    expect(bubble(0).at.y).toBeGreaterThan(1.6);
    expect(bubble(0).at.y).toBeLessThan(1.95);
    expect([bubble(2).at.x, bubble(2).at.z]).toEqual([19, 0]);
    expect(bubble(2).at.y).toBeCloseTo(2.1, 0);

    // Nobody carries a bubble while somebody speaks.
    story.talkTo('ti');
    view.update(0.1, 0);
    expect(signs.visible).toBe(false);
    story.skip();
    view.gust();
    view.update(0.2, 0);
    expect([signs.visible, page.visible, sheets.visible]).toEqual([true, true, true]);
    expect([0, 1, 2].map((index) => bubble(index).shown)).toEqual([false, false, true]);
    expect([page.position.x, page.position.z]).toEqual([PAGE.x, PAGE.z]);
    // The sheets are gone after a few seconds; the page waits.
    view.update(4, 0);
    expect([page.visible, sheets.visible]).toEqual([true, false]);
    progress.mark('page-found');
    view.update(5, 0);
    expect(page.visible).toBe(false);
    expect([0, 1, 2].map((index) => bubble(index).shown)).toEqual([true, true, true]);
    tones.dispose();
  });
});

describe('somebody of the village', () => {
  const settle = (villager: Villager, player: { x: number; y: number; z: number }): void => {
    for (let i = 0; i < 240; i += 1) villager.update(DT, player);
  };

  it('stands as placed while nobody is near', () => {
    const villager = new Villager({ ...TI, facing: 0.4 });
    settle(villager, AWAY);
    expect(villager.facing).toBeCloseTo(0.4);
    expect(villager.headYaw).toBeCloseTo(0);
    expect(villager.facingAt(0.5)).toBeCloseTo(0.4);
  });

  it('turns to whoever comes near: the body most of the way, the head the rest', () => {
    const villager = new Villager(TI);
    // To the west of somebody who looks north: a quarter turn to the left.
    settle(villager, { x: -3, y: 0, z: 0 });
    expect(villager.facing).toBeGreaterThan(0.9);
    expect(villager.facing).toBeLessThan(Math.PI / 2);
    expect(villager.facing + villager.headYaw).toBeCloseTo(Math.PI / 2, 1);
    // Right behind them: the body does not turn its back on the way it stands, the head strains.
    settle(villager, { x: 0.01, y: 0, z: 3 });
    expect(Math.abs(villager.headYaw)).toBeLessThanOrEqual(1);
    // Alone again, they stand as before; by which way round they got there does not matter.
    settle(villager, AWAY);
    expect(Math.cos(villager.facing)).toBeCloseTo(1);
    expect(villager.headYaw).toBeCloseTo(0);
  });

  it('turns smoothly, and notices somebody once per visit', () => {
    const villager = new Villager(TI);
    const beside = { x: -2, y: 0, z: 0 };
    /** How often they wave in the next second. */
    const waves = (at: Point3): number =>
      Array.from({ length: 60 }, () => villager.update(DT, at)).filter(Boolean).length;
    // Not before they have turned to whoever it is.
    expect(villager.update(DT, beside)).toBe(false);
    const turned = villager.facing;
    expect(turned).toBeGreaterThan(0);
    expect(turned).toBeLessThan(0.1);
    expect(villager.facingAt(0)).toBe(0);
    expect(villager.facingAt(0.5)).toBeCloseTo(turned / 2);
    expect(waves(beside)).toBe(1);
    expect(waves(beside)).toBe(0);
    waves(AWAY);
    expect(waves(beside)).toBe(1);
    const edge = STORY_CONFIG.attentionRange;
    expect(new Villager(TI).update(DT, { x: edge + 0.1, y: 0, z: 0 })).toBe(false);
  });
});

describe('talking to somebody', () => {
  /** Somebody to talk to stands far from both dogs; a board is a little further on. */
  const PERSON = { id: 'ti', x: NOWHERE.x, z: NOWHERE.z + 4 } as const;
  /** And somebody else beside them, a little further from where the player comes. */
  const FRIEND = { id: 'na', x: NOWHERE.x + 1.2, z: NOWHERE.z + 4.4 } as const;
  const BOARD = { id: 'board', x: NOWHERE.x, z: NOWHERE.z + 7, radius: 2 };
  const reach = STORY_CONFIG.talkRange;

  function meeting() {
    const field = setupField();
    const news = new Set<string>();
    const people = {
      villagers: [{ placement: PERSON }, { placement: FRIEND }],
      active: false,
      ready: true,
      hasNews: (id: string) => news.has(id),
    };
    const interactions = new InteractionSystem(
      field.dogs.dogs,
      [BOARD],
      field.encounters,
      field.ride,
      people satisfies People,
    );
    const look = (x: number, z: number): (string | null)[] => {
      field.stand(x, z);
      field.step();
      interactions.update(DT, field.player.position);
      return [interactions.action, interactions.target];
    };
    return { ...field, people, news, talk: interactions, look };
  }

  it('is offered within reach of them, and names them', () => {
    const { talk, look, player } = meeting();
    expect(look(PERSON.x, PERSON.z - reach - 0.1)).toEqual([null, null]);
    expect(look(PERSON.x, PERSON.z - reach + 0.1)).toEqual(['talk', 'ti']);
    // The talk itself is the caller's to begin.
    expect(talk.trigger(player.position)).toBe('talk');
    const info: Record<string, number | string | boolean> = {};
    talk.describe(info);
    expect(info).toMatchObject({ prompt: 'talk', 'prompt.target': 'ti' });
  });

  it('goes to whoever, or whatever, is nearest', () => {
    const { look } = meeting();
    expect(look(BOARD.x, BOARD.z - 0.5)).toEqual(['read', 'board']);
    expect(look(BOARD.x, BOARD.z - 1.6)).toEqual(['talk', 'ti']);
  });

  it('is offered by whoever has something new to say, also from behind somebody who has not', () => {
    const { look, news } = meeting();
    const before = [PERSON.x, PERSON.z - 1.5] as const;
    expect(look(...before)).toEqual(['talk', 'ti']);
    news.add('na');
    expect(look(...before)).toEqual(['talk', 'na']);
    news.add('ti');
    expect(look(...before)).toEqual(['talk', 'ti']);
    // Out of reach is out of reach, whatever they have to say.
    news.delete('ti');
    expect(look(PERSON.x - 1.6, PERSON.z - 1.5)).toEqual(['talk', 'ti']);
  });

  it('is not offered from the saddle, in the middle of a talk, or right after one', () => {
    const { look, people, ride, talk } = meeting();
    const beside = [PERSON.x - 1, PERSON.z] as const;
    ride.riding = true;
    expect(look(...beside)).toEqual([null, null]);
    ride.riding = false;
    expect(look(...beside)).toEqual(['talk', 'ti']);
    people.active = true;
    people.ready = false;
    expect(talk.action).toBeNull();
    people.active = false;
    expect(look(...beside)).toEqual([null, null]);
    people.ready = true;
    expect(look(...beside)).toEqual(['talk', 'ti']);
    talk.reset();
    expect([talk.action, talk.target]).toEqual([null, null]);
  });

  it('is not offered while a dog is after the player', () => {
    const field = setupField();
    const person = { id: 'na', x: VANG_HOME.x + 8, z: VANG_HOME.z } as const;
    const people: People = {
      villagers: [{ placement: person }],
      active: false,
      ready: true,
      hasNews: () => false,
    };
    const talk = new InteractionSystem(field.dogs.dogs, [], field.encounters, field.ride, people);
    field.teaseVang();
    field.until('Vàng gives chase', () => field.encounters.kind === 'escape');
    field.stand(person.x - 1, person.z);
    talk.update(DT, field.player.position);
    expect(talk.action).not.toBe('talk');
  });
});

describe('what the HUD is told of a talk', () => {
  it('gets every line once, and hears when the talk is over', () => {
    const { encounters, interactions, sandals, ride } = setupField();
    const progress = new ProgressSystem();
    const story = new StorySystem(progress, STAGE);
    const published: GameplayHud[] = [];
    const reporter = new HudReporter(
      {
        encounters,
        interactions,
        progress,
        news: new NewsFeed(progress),
        sandals,
        ride,
        story,
        pastimes: { view: null },
        games: { board: null, verse: null },
        photo: { view: null },
        stock: null,
        pillion: { riding: false },
        friends: { plight: null },
        life: { word: null, hunger: null },
        fair: { ahead: false },
        clock: null,
      },
      (hud) => published.push(hud),
    );
    reporter.report();
    expect(published.at(-1)?.dialogue).toBeNull();
    story.talkTo('bac-tu');
    reporter.report();
    reporter.report();
    expect(published).toHaveLength(2);
    expect(published.at(-1)?.dialogue).toEqual({
      speaker: 'bac-tu',
      line: 'bac-tu-hello-1',
      emotion: 'happy',
      last: false,
    });
    story.advance();
    reporter.report();
    expect(published.at(-1)?.dialogue).toMatchObject({
      line: 'bac-tu-hello-2',
      emotion: 'curious',
    });
    story.skip();
    reporter.report();
    expect(published.at(-1)?.dialogue).toBeNull();
    // Meeting him is a mission of the story: it shows in what was achieved.
    expect(published.at(-1)?.score).toBe(0);
    expect(progress.hasFlag('met-bac-tu')).toBe(true);
  });
});

describe('the story in the hamlet', () => {
  const { nav, world } = createNeighborhoodNav();
  const { radius, height } = PLAYER_CONFIG;
  const person = (id: string) => {
    const found = NEIGHBORHOOD_STORY.villagers.find((villager) => villager.id === id);
    if (!found) throw new Error(`Nobody called ${id}`);
    return found;
  };
  const vang = NEIGHBORHOOD_DOGS.find(({ profile }) => profile.id === 'vang') ?? { x: 0, z: 0 };
  const page = NEIGHBORHOOD_STORY.things.find(({ flag }) => flag === 'page-found') ?? {
    x: 0,
    z: 0,
  };
  /** In the lane, in front of the friends; and in front of the shop's counter. */
  const BY_FRIENDS = { x: 1.9, z: -19.6 };
  const BY_COUNTER = { x: 2.2, z: -15.5 };

  it('has the friends stand in the open, in the way of nobody, where no dog is disturbed', () => {
    for (const id of ['ti', 'na']) {
      const { x, z, solid } = person(id);
      expect(solid).toBe(true);
      // They are solid, and there is room to stand in front of them and to talk.
      expect(world.isCircleFree(x, z, 0.1, 0.1, height)).toBe(false);
      expect(world.groundHeight(x, z, 0.1, VILLAGER_SOLID.height + 1)).toBeGreaterThan(2);
      const distance = Math.hypot(BY_FRIENDS.x - x, BY_FRIENDS.z - z);
      expect(distance).toBeLessThan(STORY_CONFIG.talkRange + 0.6);
      // Far enough from every dog's home that none of them minds a chat.
      for (const dog of NEIGHBORHOOD_DOGS) {
        expect(Math.hypot(dog.x - x, dog.z - z)).toBeGreaterThan(dog.profile.detectionRadius + 1.5);
      }
    }
    expect(world.isCircleFree(BY_FRIENDS.x, BY_FRIENDS.z, radius, 0.1, height)).toBe(true);
    // The cross lane stays open for dogs, past the two of them.
    const route = new Route();
    nav.plan(route, -6, -20, 12, -20);
    expect(route.reachesGoal).toBe(true);
  });

  it('has bác Tư behind his counter, to be spoken to from the lane and from nowhere else', () => {
    const { x, y = 0, z, solid, facing } = person('bac-tu');
    expect([solid, facing]).toEqual([false, FACING.west]);
    // Inside the shop, which is solid as a whole, on its floor.
    expect(y).toBeGreaterThan(0.2);
    expect(world.isCircleFree(x, z, 0.2, 0.3, height)).toBe(false);
    expect(world.isCircleFree(BY_COUNTER.x, BY_COUNTER.z, radius, 0.1, height)).toBe(true);
    expect(Math.hypot(BY_COUNTER.x - x, BY_COUNTER.z - z)).toBeLessThan(STORY_CONFIG.talkRange);
    // Behind the shop and at its corner on the cross lane he is out of reach: nobody talks to
    // him through a wall. South of the shop the hedge leaves no room to stand at all.
    for (const [fromX, fromZ] of [
      [x + 3.2, z],
      [x + 2, -18.5],
    ] as const) {
      const spot = `${String(fromX)}, ${String(fromZ)}`;
      expect(world.isCircleFree(fromX, fromZ, radius, 0.1, height), spot).toBe(true);
      expect(Math.hypot(fromX - x, fromZ - z), spot).toBeGreaterThan(STORY_CONFIG.talkRange);
    }
  });

  it('lets the page come down in the lane before the gate of Vàng: near enough to be barked at', () => {
    expect(world.isCircleFree(page.x, page.z, radius, 0.1, height)).toBe(true);
    expect(world.groundHeight(page.x, page.z, radius, 0.5)).toBe(0);
    const fromHome = Math.hypot(page.x - vang.x, page.z - vang.z);
    expect(fromHome).toBeLessThan(DOG_PROFILES.vang.detectionRadius);
    expect(fromHome).toBeGreaterThan(2.5);
    // Not in the yard itself, and not where the player would be safe anyway.
    expect(Math.abs(page.x)).toBeLessThan(2.05);
    expect(page.z).toBeLessThan(NEIGHBORHOOD_SAFE_ZONE.minZ - 5);
    // From it the gate of the village, and safety, is one straight run down the lane.
    expect(world.isSegmentClear(page.x, page.z, 0, -1, radius, 0.1, height)).toBe(true);
  });

  it('is played from the first hello to the end of Chapter 1, and remembered after a reload', () => {
    const { storage } = createFakeStorage();
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    const game = playHamlet(nav, progress);
    const { scene, hud, info, step, run, goTo, until } = game;
    const chapters = () => progress.getSnapshot().story.map(({ state }) => state);
    expect(info()).toMatchObject({
      dialogue: '',
      'story.things': '',
      'story.news': 'ti,na,bac-tu,mother,ba-sau,father',
    });

    goTo(0, -3);
    goTo(BY_FRIENDS.x, BY_FRIENDS.z, true, 0.4);
    run(0.2);
    expect(hud().prompt?.action).toBe('talk');
    expect(['ti', 'na']).toContain(hud().prompt?.target);
    step({ interactPressed: true });
    expect(hud()).toMatchObject({ dialogue: { speaker: 'ti', line: 'intro-1' }, prompt: null });
    // Whoever speaks to somebody waves, and listens: no walking off, no sandals.
    expect(info().waving).toBe(true);
    const before = [info().x, info().z, info().sandals];
    run(0.5, { moveY: 1, sprint: true, jumpPressed: true, throwPressed: true });
    expect([info().x, info().z, info().sandals]).toEqual(before);
    expect(info().dialogue).toBe('intro-1');
    for (const line of ['intro-2', 'intro-3', 'intro-4', 'intro-5', 'intro-6']) {
      step({ interactPressed: true });
      expect(hud().dialogue?.line).toBe(line);
    }
    step({ interactPressed: true });
    expect(hud().dialogue).toBeNull();
    expect(info()).toMatchObject({ 'progress.story': 'met-friends', 'story.things': 'page-found' });
    expect(info().encounter).toBe('none');

    // The page lies before Vàng's gate. Nobody teases anybody; whether Vàng barks is up to Vàng.
    until(
      'the page is picked up',
      () => {
        game.stepTo(page.x + 0.5, page.z, false);
        return info()['story.things'] === '';
      },
      40,
    );
    expect(info()['progress.story']).toBe('met-friends,page-found');
    // Back to the friends, by the gate of the village if Vàng insists.
    until(
      'nobody is after the player',
      () => {
        if (info().encounter !== 'none') game.stepTo(0, 3);
        return info().encounter === 'none' && hud().warning === null;
      },
      60,
    );
    until(
      'the friends can be spoken to',
      () => {
        game.stepTo(BY_FRIENDS.x, BY_FRIENDS.z, false);
        const near = Math.hypot(game.read('x') - BY_FRIENDS.x, game.read('z') - BY_FRIENDS.z) < 0.5;
        return near && hud().prompt?.action === 'talk';
      },
      90,
    );
    step({ interactPressed: true });
    expect(hud().dialogue).toMatchObject({ speaker: 'na', line: 'page-back-1' });
    step({ skipPressed: true });
    expect(hud().dialogue).toBeNull();
    expect(chapters().slice(0, 2)).toEqual(['active', 'active']);

    until(
      'bác Tư can be spoken to',
      () => {
        game.stepTo(BY_COUNTER.x, BY_COUNTER.z, false);
        return hud().prompt?.target === 'bac-tu';
      },
      40,
    );
    step({ interactPressed: true });
    expect(hud().dialogue?.line).toBe('bac-tu-hello-1');
    step({ skipPressed: true });
    expect(info()['progress.story']).toBe('met-friends,page-found,page-returned,met-bac-tu');
    expect(chapters()[1]).toBe('completed');
    // The points of the story: 50 + 50 + 100 + 20, whatever else was found on the way.
    const story = progress.getSnapshot().missions.filter(({ id }) => id.startsWith('story-'));
    expect(story.slice(0, 4).map(({ state }) => state)).toEqual(Array(4).fill('completed'));
    // And Chapter 2 opens: Na has something to tell.
    expect(chapters()[2]).toBe('active');
    scene.dispose();

    // The next visit: everything is as it was left, and Tí just chats.
    const again = new ProgressSystem({ store: new SaveStore(storage) });
    const next = playHamlet(nav, again);
    expect(next.info()).toMatchObject({
      'story.things': '',
      'story.news': 'na,mother,ba-sau,father',
    });
    expect(again.getSnapshot().story).toEqual(progress.getSnapshot().story);
    next.goTo(0, -3);
    next.goTo(BY_FRIENDS.x, BY_FRIENDS.z, true, 0.4);
    next.run(0.2);
    next.step({ interactPressed: true });
    expect(['ti-chatter-1', 'shortcuts-1']).toContain(next.hud().dialogue?.line);
    next.scene.dispose();
  }, 120_000);

  it('breaks a talk off, with nothing settled, when the player goes back to the spawn', () => {
    const { scene, hud, info, step, run, goTo } = playHamlet(nav);
    goTo(0, -3);
    goTo(BY_FRIENDS.x, BY_FRIENDS.z, true, 0.4);
    run(0.2);
    step({ interactPressed: true });
    step({ interactPressed: true });
    expect(hud().dialogue?.line).toBe('intro-2');
    // Resetting works while listening, as pausing does.
    run(1);
    step({ resetPressed: true });
    expect(hud().dialogue).toBeNull();
    expect(info()).toMatchObject({ 'progress.story': '', 'story.things': '', z: 5.5 });
    scene.dispose();
  });

  it('turns the camera to whoever speaks, unless the player holds it', () => {
    const { scene, info, step, run, goTo } = playHamlet(nav);
    goTo(0, -3);
    goTo(BY_FRIENDS.x, BY_FRIENDS.z, true, 0.4);
    run(0.2);
    step({ interactPressed: true });
    // A player who has just turned the camera keeps it for a moment.
    step({ lookX: 0.05 });
    const [yaw, facing] = [Number(info().cameraYaw), Number(info().facing)];
    run(0.3);
    expect(Number(info().cameraYaw)).toBeCloseTo(yaw, 5);
    run(3);
    // Round to over the listener's shoulder, where the speaker is in view.
    const turned = Number(info().cameraYaw);
    expect(Math.abs(Math.sin(turned - facing - 0.55))).toBeLessThan(0.1);
    expect(Math.cos(turned - facing)).toBeGreaterThan(0.7);
    scene.dispose();
  });
});
