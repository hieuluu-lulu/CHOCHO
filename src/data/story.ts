import type { DogId } from './dogs';
import type { FigureLookId } from './figureLooks';
import type { MissionId } from './missions';
import type { StoryFlag } from './storyFlags';

/**
 * The story "Mùa hè náo loạn" as data: who speaks, which chapters there are with the missions
 * that make them up, and what of the story lies about in the world. What is said is in
 * `dialogues.ts`. See `docs/12_STORY_DESIGN.md`. Ids are written into saves and looked up in the
 * UI strings: never rename one.
 */

/** People who speak. What they are called is in the UI strings. */
export const SPEAKER_IDS = [
  'ti',
  'na',
  'bac-tu',
  'co-hanh',
  'chu-bay',
  'ba-sau',
  'ong-lai',
] as const;
export type SpeakerId = (typeof SPEAKER_IDS)[number];

/** What each of them looks like. */
export const SPEAKER_LOOKS: Readonly<Record<SpeakerId, FigureLookId>> = {
  ti: 'ti',
  na: 'na',
  'bac-tu': 'bacTu',
  'co-hanh': 'coHanh',
  'chu-bay': 'chuBay',
  'ba-sau': 'baSau',
  'ong-lai': 'ongLai',
};

/** How high each of them speaks: 1 is the middle, children are above it. */
export const SPEAKER_VOICES: Readonly<Record<SpeakerId, number>> = {
  ti: 1.25,
  na: 1.5,
  'bac-tu': 0.8,
  'co-hanh': 1.15,
  'chu-bay': 0.9,
  'ba-sau': 1.05,
  'ong-lai': 0.7,
};

export type Emotion = 'happy' | 'worried' | 'surprised' | 'annoyed' | 'curious';

/**
 * What happens in the world when a talk ends. `wind` takes the sheets of the list; `gust` blows
 * through the yard of the communal house; `bark` is Ú, heard all the way from the market;
 * `dinner` is the loudspeaker, and the postcard.
 */
export type StoryEvent = 'wind' | 'gust' | 'bark' | 'dinner';

/** When something of the story is there: everything named has to hold. */
export interface StoryCondition {
  /** All of this has happened. */
  readonly after?: readonly StoryFlag[];
  /** This mission is open: it can be worked on, or is done already. */
  readonly since?: MissionId;
  /** This mission is done. */
  readonly done?: MissionId;
}

/** What a thing of the story looks like. */
export type StoryThingKind = 'page' | 'arrow' | 'stash' | 'hat' | 'ball';

/**
 * Something of the story that lies, or is drawn, somewhere in the world until the player has
 * been there: reaching it is what sets its flag. Where it lies is area data.
 */
export interface StoryThing extends StoryCondition {
  readonly flag: StoryFlag;
  readonly kind: StoryThingKind;
}

export const STORY_THINGS = [
  { flag: 'page-found', kind: 'page', after: ['met-friends'] },
  // Chalk arrows of Na's, halfway along each shortcut: whoever reaches one has taken it.
  { flag: 'shortcut-yard', kind: 'arrow', since: 'story-shortcuts' },
  { flag: 'shortcut-house', kind: 'arrow', since: 'story-shortcuts' },
  { flag: 'den-found', kind: 'stash', since: 'story-den' },
  { flag: 'hat-steps', kind: 'hat', since: 'story-hats' },
  { flag: 'hat-urn', kind: 'hat', since: 'story-hats' },
  { flag: 'hat-tree', kind: 'hat', since: 'story-hats' },
  { flag: 'ball-found', kind: 'ball', since: 'story-ball' },
  { flag: 'last-page-found', kind: 'page', after: ['page-fell'] },
] as const satisfies readonly StoryThing[];

/** The flags that are set by reaching something, as opposed to by a talk. */
export type StoryThingFlag = (typeof STORY_THINGS)[number]['flag'];

/**
 * Dogs that the way of these missions leads past, as near as a step: while one of them is to be
 * done, the dog lets the player pass, so that nobody has to frighten it to get on in the story.
 * Whoever teases it still gets what they asked for.
 */
export const DOGS_AT_EASE: Readonly<Partial<Record<DogId, readonly MissionId[]>>> = {
  muc: ['story-shortcuts', 'story-den', 'story-run'],
};

export interface StoryChapter {
  readonly id: string;
  readonly titleKey: string;
  readonly summaryKey: string;
  /** Done when all of these are. */
  readonly missionIds: readonly MissionId[];
  /** Chapters that open once this one is done. */
  readonly unlocks: readonly string[];
}

export const STORY_CHAPTERS = [
  {
    id: 'prologue',
    titleKey: 'prologue',
    summaryKey: 'prologue',
    missionIds: ['first-steps', 'story-meet-friends'],
    unlocks: ['chapter-1'],
  },
  {
    id: 'chapter-1',
    titleKey: 'chapter-1',
    summaryKey: 'chapter-1',
    missionIds: ['story-find-page', 'story-return-page', 'story-meet-bac-tu'],
    unlocks: ['chapter-2'],
  },
  {
    id: 'chapter-2',
    titleKey: 'chapter-2',
    summaryKey: 'chapter-2',
    missionIds: ['story-plan', 'story-shortcuts', 'story-den', 'story-keepsakes', 'story-run'],
    unlocks: ['chapter-3'],
  },
  {
    id: 'chapter-3',
    titleKey: 'chapter-3',
    summaryKey: 'chapter-3',
    missionIds: ['story-dare', 'story-follow-bong', 'story-race-told'],
    unlocks: ['chapter-4'],
  },
  {
    id: 'chapter-4',
    titleKey: 'chapter-4',
    summaryKey: 'chapter-4',
    missionIds: ['story-parcel', 'story-deliver', 'story-hats', 'story-ball', 'story-yard-calm'],
    unlocks: ['chapter-5'],
  },
  {
    id: 'chapter-5',
    titleKey: 'chapter-5',
    summaryKey: 'chapter-5',
    missionIds: ['story-missing', 'story-clues', 'story-last-page', 'story-reunion'],
    unlocks: ['epilogue'],
  },
  {
    id: 'epilogue',
    titleKey: 'epilogue',
    summaryKey: 'epilogue',
    missionIds: ['story-ending'],
    unlocks: [],
  },
] as const satisfies readonly StoryChapter[];

export type ChapterId = (typeof STORY_CHAPTERS)[number]['id'];

/** The last day of the story turns to evening here, and it is evening until the next visit. */
export const EVENING: { readonly from: StoryFlag; readonly ending: StoryFlag } = {
  from: 'last-page-missing',
  ending: 'list-pinned',
};

export const STORY_CONFIG = {
  /** Somebody can be talked to from this close. */
  talkRange: 2.6,
  /** A villager turns to look at whoever comes this close. */
  attentionRange: 6,
  /** Greeted from this close they turn all the way round and wave, and stay like that for a while. */
  hailRange: 8,
  hailTime: 2.1,
  /** Something that lies about is picked up from this close. */
  pickupRadius: 1,
  /** Seconds after a talk before the next can begin, or what it handed over is put away. */
  talkPause: 0.6,
  /** Seconds that something takes to come flying, or rolling, to where it will lie. */
  arrivalTime: 1.8,
  /** Seconds in which day turns to evening. */
  duskTime: 8,
} as const;
