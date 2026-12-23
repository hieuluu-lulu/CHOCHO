import type { Emotion, SpeakerId, StoryCondition, StoryEvent } from './story';
import type { StoryFlag } from './storyFlags';

/** One thing somebody says. The words are in the UI strings, under `textKey`. */
export interface DialogueLine {
  readonly id: string;
  readonly speakerId: SpeakerId;
  readonly textKey: string;
  readonly emotion?: Emotion;
  /** The line after it; the talk ends where there is none. */
  readonly nextId?: string;
}

/**
 * A talk: who has it to say, when, and what it settles once it has been heard or skipped to its
 * end. Whoever is spoken to says the first of their talks, in the order below, that still
 * settles something; with none left, the last of those that hold. So chatter stands behind what
 * it comments on.
 */
export interface StoryDialogue extends StoryCondition {
  readonly id: string;
  /** Whoever can be asked for it. The compass leads to the first of them. */
  readonly by: readonly SpeakerId[];
  /** Its lines, each by one speaker in one mood. Their words are found by `<id>-<number>`. */
  readonly lines: readonly (readonly [speaker: SpeakerId, emotion: Emotion])[];
  readonly grants?: readonly StoryFlag[];
  readonly event?: StoryEvent;
}

export const DIALOGUES = [
  // --- The prologue: the list, the deadline, and the gust of wind. ---
  {
    id: 'intro',
    by: ['ti', 'na'],
    lines: [
      ['ti', 'happy'],
      ['na', 'curious'],
      ['ti', 'happy'],
      ['na', 'worried'],
      ['ti', 'surprised'],
      ['na', 'worried'],
    ],
    grants: ['met-friends'],
    event: 'wind',
  },
  { id: 'ti-waiting', by: ['ti'], after: ['met-friends'], lines: [['ti', 'curious']] },
  { id: 'na-waiting', by: ['na'], after: ['met-friends'], lines: [['na', 'worried']] },
  // --- Chapter 1 ---
  {
    id: 'page-back',
    by: ['ti', 'na'],
    after: ['page-found'],
    lines: [
      ['na', 'happy'],
      ['ti', 'surprised'],
      ['na', 'curious'],
    ],
    grants: ['page-returned'],
  },
  { id: 'ti-chatter', by: ['ti'], after: ['page-returned'], lines: [['ti', 'happy']] },
  { id: 'na-chatter', by: ['na'], after: ['page-returned'], lines: [['na', 'curious']] },
  {
    id: 'bac-tu-hello',
    by: ['bac-tu'],
    lines: [
      ['bac-tu', 'happy'],
      ['bac-tu', 'curious'],
      ['bac-tu', 'happy'],
    ],
    grants: ['met-bac-tu'],
  },
  { id: 'bac-tu-again', by: ['bac-tu'], after: ['met-bac-tu'], lines: [['bac-tu', 'happy']] },
  // --- Chapter 2: Na's shortcuts ---
  {
    id: 'shortcuts',
    by: ['na'],
    since: 'story-plan',
    lines: [
      ['na', 'curious'],
      ['na', 'happy'],
      ['ti', 'curious'],
    ],
    grants: ['shortcuts-told'],
  },
  { id: 'ti-shortcuts', by: ['ti'], after: ['shortcuts-told'], lines: [['ti', 'surprised']] },
  { id: 'na-shortcuts', by: ['na'], after: ['shortcuts-told'], lines: [['na', 'curious']] },
  { id: 'na-run', by: ['na'], since: 'story-run', lines: [['na', 'happy']] },
  { id: 'na-ran', by: ['na'], done: 'story-run', lines: [['na', 'happy']] },
  // --- Chapter 3: Tí's dare ---
  {
    id: 'dare',
    by: ['ti'],
    since: 'story-dare',
    lines: [
      ['ti', 'happy'],
      ['na', 'curious'],
      ['ti', 'curious'],
    ],
    grants: ['race-agreed'],
  },
  { id: 'ti-race', by: ['ti'], after: ['race-agreed'], lines: [['ti', 'happy']] },
  { id: 'na-race', by: ['na'], after: ['race-agreed'], lines: [['na', 'curious']] },
  {
    id: 'race-done',
    by: ['ti', 'na'],
    since: 'story-race-told',
    lines: [
      ['ti', 'surprised'],
      ['na', 'happy'],
      ['ti', 'happy'],
    ],
    grants: ['race-told'],
  },
  { id: 'ti-parcel', by: ['ti'], after: ['race-told'], lines: [['ti', 'curious']] },
  { id: 'na-parcel', by: ['na'], after: ['race-told'], lines: [['na', 'happy']] },
  // --- Chapter 4: uproar at the communal house ---
  {
    id: 'parcel',
    by: ['bac-tu'],
    since: 'story-parcel',
    lines: [
      ['bac-tu', 'happy'],
      ['bac-tu', 'curious'],
    ],
    grants: ['parcel-taken'],
  },
  { id: 'ti-yard', by: ['ti'], after: ['parcel-taken'], lines: [['ti', 'happy']] },
  { id: 'bac-tu-parcel', by: ['bac-tu'], after: ['parcel-taken'], lines: [['bac-tu', 'curious']] },
  {
    id: 'bac-tu-thanks',
    by: ['bac-tu'],
    after: ['parcel-delivered'],
    lines: [['bac-tu', 'happy']],
  },
  { id: 'hanh-hello', by: ['co-hanh'], lines: [['co-hanh', 'curious']] },
  {
    id: 'delivery',
    by: ['co-hanh'],
    after: ['parcel-taken'],
    lines: [
      ['co-hanh', 'happy'],
      ['co-hanh', 'surprised'],
      ['co-hanh', 'worried'],
    ],
    grants: ['parcel-delivered'],
    event: 'gust',
  },
  {
    id: 'hanh-tidy',
    by: ['co-hanh'],
    after: ['parcel-delivered'],
    lines: [['co-hanh', 'worried']],
  },
  {
    id: 'calm',
    by: ['co-hanh'],
    since: 'story-yard-calm',
    lines: [
      ['co-hanh', 'happy'],
      ['co-hanh', 'happy'],
    ],
    grants: ['yard-calm'],
  },
  { id: 'hanh-calm', by: ['co-hanh'], after: ['yard-calm'], lines: [['co-hanh', 'happy']] },
  // --- Chapter 5: the last page ---
  {
    id: 'missing',
    by: ['na', 'ti'],
    since: 'story-missing',
    lines: [
      ['na', 'worried'],
      ['ti', 'surprised'],
      ['na', 'curious'],
    ],
    grants: ['last-page-missing'],
  },
  { id: 'ti-missing', by: ['ti'], after: ['last-page-missing'], lines: [['ti', 'worried']] },
  { id: 'na-missing', by: ['na'], after: ['last-page-missing'], lines: [['na', 'curious']] },
  {
    id: 'clue-shop',
    by: ['bac-tu'],
    after: ['last-page-missing'],
    lines: [['bac-tu', 'curious']],
    grants: ['clue-shop'],
  },
  { id: 'bac-tu-clue', by: ['bac-tu'], after: ['clue-shop'], lines: [['bac-tu', 'curious']] },
  {
    id: 'clue-repair',
    by: ['chu-bay'],
    after: ['last-page-missing'],
    lines: [['chu-bay', 'curious']],
    grants: ['clue-repair'],
  },
  {
    id: 'clue-yard',
    by: ['co-hanh'],
    after: ['last-page-missing'],
    lines: [['co-hanh', 'curious']],
    grants: ['clue-yard'],
  },
  {
    id: 'bac-tu-backpack',
    by: ['bac-tu'],
    after: ['clue-shop', 'clue-repair', 'clue-yard'],
    lines: [['bac-tu', 'happy']],
  },
  {
    id: 'backpack',
    by: ['ti', 'na'],
    since: 'story-last-page',
    lines: [
      ['na', 'curious'],
      ['ti', 'annoyed'],
    ],
    grants: ['page-fell'],
    event: 'bark',
  },
  { id: 'fallen', by: ['ti', 'na'], after: ['page-fell'], lines: [['na', 'surprised']] },
  {
    id: 'reunion',
    by: ['ti', 'na'],
    since: 'story-reunion',
    lines: [
      ['ti', 'surprised'],
      ['na', 'happy'],
      ['ti', 'happy'],
    ],
    grants: ['list-complete'],
  },
  { id: 'pin-it', by: ['ti', 'na'], after: ['list-complete'], lines: [['na', 'happy']] },
  // --- The ending ---
  {
    id: 'ending',
    by: ['bac-tu'],
    since: 'story-ending',
    lines: [
      ['bac-tu', 'happy'],
      ['bac-tu', 'happy'],
      ['ti', 'surprised'],
      ['na', 'happy'],
    ],
    grants: ['list-pinned'],
    event: 'dinner',
  },
  { id: 'bac-tu-after', by: ['bac-tu'], after: ['list-pinned'], lines: [['bac-tu', 'happy']] },
  { id: 'ti-after', by: ['ti'], after: ['list-pinned'], lines: [['ti', 'happy']] },
  { id: 'na-after', by: ['na'], after: ['list-pinned'], lines: [['na', 'happy']] },
  // --- Beside the story: a bell to try out, and a snack for the ferryman ---
  {
    id: 'bay-hello',
    by: ['chu-bay'],
    lines: [
      ['chu-bay', 'happy'],
      ['chu-bay', 'curious'],
    ],
  },
  { id: 'bay-thanks', by: ['chu-bay'], done: 'bell-ride', lines: [['chu-bay', 'happy']] },
  {
    id: 'snack',
    by: ['ba-sau'],
    lines: [
      ['ba-sau', 'happy'],
      ['ba-sau', 'curious'],
    ],
    grants: ['snack-taken'],
  },
  { id: 'sau-waiting', by: ['ba-sau'], after: ['snack-taken'], lines: [['ba-sau', 'worried']] },
  { id: 'sau-thanks', by: ['ba-sau'], after: ['snack-delivered'], lines: [['ba-sau', 'happy']] },
  { id: 'lai-hello', by: ['ong-lai'], lines: [['ong-lai', 'curious']] },
  {
    id: 'lai-snack',
    by: ['ong-lai'],
    after: ['snack-taken'],
    lines: [
      ['ong-lai', 'surprised'],
      ['ong-lai', 'happy'],
    ],
    grants: ['snack-delivered'],
  },
  { id: 'lai-after', by: ['ong-lai'], after: ['snack-delivered'], lines: [['ong-lai', 'happy']] },
] as const satisfies readonly StoryDialogue[];

export type DialogueId = (typeof DIALOGUES)[number]['id'];

/** The id of a talk's line; `index` counts from 0. */
export const lineId = (dialogue: string, index: number): string =>
  `${dialogue}-${String(index + 1)}`;

/** Every line of every talk, linked to the next as the story design describes them. */
export const DIALOGUE_LINES: readonly DialogueLine[] = DIALOGUES.flatMap(({ id, lines }) =>
  lines.map(([speakerId, emotion], index): DialogueLine => {
    const line = lineId(id, index);
    const next = index + 1 < lines.length ? { nextId: lineId(id, index + 1) } : {};
    return { id: line, speakerId, textKey: line, emotion, ...next };
  }),
);
