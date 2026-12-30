import type { DogId } from './dogs';
import type { FigureLookId } from './figureLooks';
import type { MissionId } from './missions';
import type { StoryFlag } from './storyFlags';

/**
 * The story as data, "Mùa hè náo loạn" and its second part, "Chiếc hộp bốn mươi năm": who speaks,
 * which chapters there are with the missions that make them up, and what of the story lies about in
 * the world. What is said is in `dialogues.ts`. See `docs/12_STORY_DESIGN.md`. Ids are written into
 * saves and looked up in the UI strings: never rename one.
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
  'mother',
  'father',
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
  mother: 'mother',
  father: 'father',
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
  mother: 1.1,
  father: 0.86,
};

export type Emotion = 'happy' | 'worried' | 'surprised' | 'annoyed' | 'curious';

/**
 * What happens in the world when a talk ends. `wind` takes the sheets of the list; `gust` blows
 * through the yard of the communal house; `bark` is Ú, heard all the way from the market;
 * `dinner` is the loudspeaker, and the postcard; `festival` opens the box, and sets lanterns
 * afloat on the river.
 */
export type StoryEvent = 'wind' | 'gust' | 'bark' | 'dinner' | 'festival';

/** When something of the story is there: everything named has to hold. */
export interface StoryCondition {
  /** All of this has happened. */
  readonly after?: readonly StoryFlag[];
  /** This mission is open: it can be worked on, or is done already. */
  readonly since?: MissionId;
  /** This mission is done. */
  readonly done?: MissionId;
  /** Only from the evening on, until the sun is up. */
  readonly dark?: true;
  /** Only to whoever wakes them up at night: their first words then, and the only ones. */
  readonly abed?: true;
  /** Only to whoever calls them to the door while they are at home, and up. */
  readonly indoors?: true;
  /** Only to whoever meets them at the fair: their first words then. */
  readonly outing?: true;
}

/** What a thing of the story looks like. */
export type StoryThingKind =
  | 'page'
  | 'arrow'
  | 'stash'
  | 'hat'
  | 'ball'
  | 'photo'
  | 'corner'
  | 'carving'
  | 'box'
  | 'key'
  | 'lamp';

/**
 * Something of the story that lies, or is drawn, somewhere in the world until the player has
 * been there: reaching it is what sets its flag. Where it lies is area data.
 */
export interface StoryThing extends StoryCondition {
  readonly flag: StoryFlag;
  readonly kind: StoryThingKind;
  /** What there is to read, or to look at, on whatever was found: the id of a notice. */
  readonly note?: string;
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
  // Part Two.
  { flag: 'photo-seen', kind: 'photo', after: ['photo-noticed'], note: 'torn-photo' },
  { flag: 'corner-school', kind: 'corner', after: ['tale-sau'] },
  { flag: 'corner-bridge', kind: 'corner', after: ['tale-bay'] },
  {
    flag: 'carving-pagoda',
    kind: 'carving',
    since: 'story-carvings',
    note: 'carving-pagoda',
  },
  {
    flag: 'carving-egrets',
    kind: 'carving',
    since: 'story-carvings',
    note: 'carving-egrets',
  },
  {
    flag: 'carving-lighthouse',
    kind: 'carving',
    since: 'story-carvings',
    note: 'carving-lighthouse',
  },
  { flag: 'box-found', kind: 'box', since: 'story-box', note: 'old-box' },
  { flag: 'key-found', kind: 'key', since: 'story-key', note: 'old-key' },
  // Along the dike road, from the village gate to the landing.
  { flag: 'lamp-gate', kind: 'lamp', since: 'story-lamps' },
  { flag: 'lamp-garden', kind: 'lamp', since: 'story-lamps' },
  { flag: 'lamp-meadow', kind: 'lamp', since: 'story-lamps' },
  { flag: 'lamp-landing', kind: 'lamp', since: 'story-lamps' },
] as const satisfies readonly StoryThing[];

/** The flags that are set by reaching something, as opposed to by a talk. */
export type StoryThingFlag = (typeof STORY_THINGS)[number]['flag'];

/**
 * Among friends one who finds something has found it for everybody who is looking for it too. An
 * arrow is not found but followed: whoever has not been there does not know the way.
 */
export const isShared = (kind: StoryThingKind): boolean => kind !== 'arrow';

/**
 * Dogs that the way of these missions leads past, as near as a step: while one of them is to be
 * done, the dog lets the player pass, so that nobody has to frighten it to get on in the story.
 * Whoever teases it still gets what they asked for.
 */
export const DOGS_AT_EASE: Readonly<Partial<Record<DogId, readonly MissionId[]>>> = {
  muc: ['story-shortcuts', 'story-den', 'story-run', 'story-key'],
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
    unlocks: ['chapter-6'],
  },
  // Part Two: "Chiếc hộp bốn mươi năm".
  {
    id: 'chapter-6',
    titleKey: 'chapter-6',
    summaryKey: 'chapter-6',
    missionIds: ['story-photo', 'story-photo-ask'],
    unlocks: ['chapter-7'],
  },
  {
    id: 'chapter-7',
    titleKey: 'chapter-7',
    summaryKey: 'chapter-7',
    missionIds: ['story-market-tales', 'story-corners'],
    unlocks: ['chapter-8'],
  },
  {
    id: 'chapter-8',
    titleKey: 'chapter-8',
    summaryKey: 'chapter-8',
    missionIds: ['story-two-sides', 'story-mend-photo'],
    unlocks: ['chapter-9'],
  },
  {
    id: 'chapter-9',
    titleKey: 'chapter-9',
    summaryKey: 'chapter-9',
    missionIds: ['story-carvings', 'story-box', 'story-box-told'],
    unlocks: ['chapter-10'],
  },
  {
    id: 'chapter-10',
    titleKey: 'chapter-10',
    summaryKey: 'chapter-10',
    missionIds: ['story-key', 'story-make-up'],
    unlocks: ['epilogue-2'],
  },
  {
    id: 'epilogue-2',
    titleKey: 'epilogue-2',
    summaryKey: 'epilogue-2',
    missionIds: ['story-lanterns', 'story-lamps', 'story-festival'],
    unlocks: [],
  },
] as const satisfies readonly StoryChapter[];

export type ChapterId = (typeof STORY_CHAPTERS)[number]['id'];

/** What the end of each part leaves in the journal, once that chapter is done: a notice. */
export const STORY_MEMENTOS = [
  { chapter: 'epilogue', notice: 'postcard' },
  { chapter: 'epilogue-2', notice: 'mended-photo' },
] as const satisfies readonly { chapter: ChapterId; notice: string }[];

/** An evening that the story brings. */
export interface StoryEvening {
  /** It gets dark once this has happened. */
  readonly from: StoryFlag;
  /** And the day stands still for this many seconds after this has; then it goes on by itself. */
  readonly ending: StoryFlag;
  readonly lingers: number;
  /** It is over on the morning after, which sets this. */
  readonly over: StoryFlag;
  /** How dark it gets, if it is not darker already: 1 is the golden hour, 2 is night. */
  readonly dusk: 1 | 2;
}

/** The last day of Part One turns to evening here. */
export const EVENING: StoryEvening = {
  from: 'last-page-missing',
  ending: 'list-pinned',
  lingers: 75,
  over: 'morning-after-list',
  dusk: 1,
};
/** And the last of Part Two to night: everybody goes down to the river. */
export const FESTIVAL: StoryEvening = {
  from: 'lantern-taken',
  ending: 'box-opened',
  lingers: 180,
  over: 'morning-after-box',
  dusk: 2,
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
  /** Nobody is seen to vanish: people go elsewhere while the player is this far from here and there. */
  unseen: 36,
} as const;
