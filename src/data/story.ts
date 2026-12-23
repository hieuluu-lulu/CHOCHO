import type { FigureLookId } from './figureLooks';
import type { MissionId } from './missions';
import type { StoryFlag } from './storyFlags';

/**
 * The story "Mùa hè náo loạn" as data: who speaks, what is said in which order, what a talk
 * settles, and the chapters with the missions that make them up. See `docs/12_STORY_DESIGN.md`.
 * Ids are written into saves and looked up in the UI strings: never rename one.
 */

/** People who speak. What they are called is in the UI strings. */
export const SPEAKER_IDS = ['ti', 'na', 'bac-tu'] as const;
export type SpeakerId = (typeof SPEAKER_IDS)[number];

/** What each of them looks like. */
export const SPEAKER_LOOKS: Readonly<Record<SpeakerId, FigureLookId>> = {
  ti: 'ti',
  na: 'na',
  'bac-tu': 'bacTu',
};

export type Emotion = 'happy' | 'worried' | 'surprised' | 'annoyed' | 'curious';

/** One thing somebody says. The words are in the UI strings, under `textKey`. */
export interface DialogueLine {
  readonly id: string;
  readonly speakerId: SpeakerId;
  readonly textKey: string;
  readonly emotion?: Emotion;
  /** The line after it; the talk ends where there is none. */
  readonly nextId?: string;
}

/** Lines in the order they are spoken, each by one speaker in one mood. */
function talk(
  id: string,
  lines: readonly (readonly [speaker: SpeakerId, emotion: Emotion])[],
): DialogueLine[] {
  return lines.map(([speakerId, emotion], index) => {
    const line = `${id}-${String(index + 1)}`;
    const next = index + 1 < lines.length ? { nextId: `${id}-${String(index + 2)}` } : {};
    return { id: line, speakerId, textKey: line, emotion, ...next };
  });
}

export const DIALOGUE_LINES: readonly DialogueLine[] = [
  // The friends at the crossroads: the list, the deadline, and the gust of wind.
  ...talk('intro', [
    ['ti', 'happy'],
    ['na', 'curious'],
    ['ti', 'happy'],
    ['na', 'worried'],
    ['ti', 'surprised'],
    ['na', 'worried'],
  ]),
  ...talk('ti-waiting', [['ti', 'curious']]),
  ...talk('na-waiting', [['na', 'worried']]),
  ...talk('page-back', [
    ['na', 'happy'],
    ['ti', 'surprised'],
    ['na', 'curious'],
  ]),
  ...talk('ti-chatter', [['ti', 'happy']]),
  ...talk('na-chatter', [['na', 'curious']]),
  ...talk('bac-tu-hello', [
    ['bac-tu', 'happy'],
    ['bac-tu', 'curious'],
    ['bac-tu', 'happy'],
  ]),
  ...talk('bac-tu-again', [['bac-tu', 'happy']]),
];

/** What happens in the world when a talk ends. */
export type StoryEvent = 'wind';

/** A talk: where it begins, and what it settles once it has been heard or skipped to its end. */
export interface StoryDialogue {
  readonly id: string;
  readonly firstLineId: string;
  readonly grants: readonly StoryFlag[];
  readonly event?: StoryEvent;
}

export const DIALOGUES = [
  { id: 'intro', firstLineId: 'intro-1', grants: ['met-friends'], event: 'wind' },
  { id: 'ti-waiting', firstLineId: 'ti-waiting-1', grants: [] },
  { id: 'na-waiting', firstLineId: 'na-waiting-1', grants: [] },
  { id: 'page-back', firstLineId: 'page-back-1', grants: ['page-returned'] },
  { id: 'ti-chatter', firstLineId: 'ti-chatter-1', grants: [] },
  { id: 'na-chatter', firstLineId: 'na-chatter-1', grants: [] },
  { id: 'bac-tu-hello', firstLineId: 'bac-tu-hello-1', grants: ['met-bac-tu'] },
  { id: 'bac-tu-again', firstLineId: 'bac-tu-again-1', grants: [] },
] as const satisfies readonly StoryDialogue[];

export type DialogueId = (typeof DIALOGUES)[number]['id'];

export interface StoryChapter {
  readonly id: string;
  readonly titleKey: string;
  readonly summaryKey: string;
  /** Done when all of these are; a chapter that is only planned has none yet. */
  readonly missionIds: readonly MissionId[];
  readonly startDialogueId?: DialogueId;
  readonly completionDialogueId?: DialogueId;
  /** Chapters that open once this one is done. */
  readonly unlocks: readonly string[];
}

/**
 * The prologue and Chapter 1 can be played. Chapters 2 to 5 are here as the story names them,
 * ready for their missions.
 */
export const STORY_CHAPTERS = [
  {
    id: 'prologue',
    titleKey: 'prologue',
    summaryKey: 'prologue',
    missionIds: ['first-steps', 'story-meet-friends'],
    startDialogueId: 'intro',
    unlocks: ['chapter-1'],
  },
  {
    id: 'chapter-1',
    titleKey: 'chapter-1',
    summaryKey: 'chapter-1',
    missionIds: ['story-find-page', 'story-return-page', 'story-meet-bac-tu'],
    completionDialogueId: 'page-back',
    unlocks: ['chapter-2'],
  },
  {
    id: 'chapter-2',
    titleKey: 'chapter-2',
    summaryKey: 'chapter-2',
    missionIds: [],
    unlocks: ['chapter-3'],
  },
  {
    id: 'chapter-3',
    titleKey: 'chapter-3',
    summaryKey: 'chapter-3',
    missionIds: [],
    unlocks: ['chapter-4'],
  },
  {
    id: 'chapter-4',
    titleKey: 'chapter-4',
    summaryKey: 'chapter-4',
    missionIds: [],
    unlocks: ['chapter-5'],
  },
  { id: 'chapter-5', titleKey: 'chapter-5', summaryKey: 'chapter-5', missionIds: [], unlocks: [] },
] as const satisfies readonly StoryChapter[];

export type ChapterId = (typeof STORY_CHAPTERS)[number]['id'];

/**
 * Where each thing that happens in the story happens: with somebody, or where the page lies. The
 * compass points there while a mission waits for it.
 */
export const FLAG_PLACES: Readonly<Record<StoryFlag, SpeakerId | 'page'>> = {
  'met-friends': 'ti',
  'page-found': 'page',
  'page-returned': 'ti',
  'met-bac-tu': 'bac-tu',
};

export const STORY_CONFIG = {
  /** Somebody can be talked to from this close. */
  talkRange: 2.6,
  /** A villager turns to look at whoever comes this close. */
  attentionRange: 6,
  /** The page that the wind took is picked up from this close. */
  pickupRadius: 1,
  /** Seconds after a talk before the next can begin. */
  talkPause: 0.6,
} as const;
