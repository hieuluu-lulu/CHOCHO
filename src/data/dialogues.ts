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
  // --- Part Two, Chapter 6: an old photograph behind the list ---
  {
    id: 'photo',
    by: ['na', 'ti'],
    since: 'story-photo',
    after: ['morning-after-list'],
    lines: [
      ['na', 'curious'],
      ['ti', 'surprised'],
      ['na', 'happy'],
    ],
    grants: ['photo-noticed'],
  },
  { id: 'ti-photo', by: ['ti'], after: ['photo-noticed'], lines: [['ti', 'happy']] },
  { id: 'na-photo', by: ['na'], after: ['photo-noticed'], lines: [['na', 'curious']] },
  {
    id: 'photo-ask',
    by: ['bac-tu'],
    after: ['photo-seen'],
    lines: [
      ['bac-tu', 'surprised'],
      ['bac-tu', 'worried'],
      ['bac-tu', 'curious'],
    ],
    grants: ['photo-asked'],
  },
  { id: 'bac-tu-photo', by: ['bac-tu'], after: ['photo-asked'], lines: [['bac-tu', 'worried']] },
  // --- Chapter 7: the two at the market ---
  { id: 'ti-corners', by: ['ti'], after: ['photo-asked'], lines: [['ti', 'happy']] },
  { id: 'na-corners', by: ['na'], after: ['photo-asked'], lines: [['na', 'curious']] },
  {
    id: 'tale-sau',
    by: ['ba-sau'],
    after: ['photo-asked'],
    lines: [
      ['ba-sau', 'surprised'],
      ['ba-sau', 'happy'],
      ['ba-sau', 'curious'],
      ['ba-sau', 'happy'],
    ],
    grants: ['tale-sau'],
  },
  {
    id: 'tale-bay',
    by: ['chu-bay'],
    after: ['photo-asked'],
    lines: [
      ['chu-bay', 'happy'],
      ['chu-bay', 'curious'],
      ['chu-bay', 'worried'],
    ],
    grants: ['tale-bay'],
  },
  // --- Chapter 8: two sides of a river ---
  {
    id: 'tale-lai',
    by: ['ong-lai'],
    since: 'story-two-sides',
    lines: [
      ['ong-lai', 'annoyed'],
      ['ong-lai', 'worried'],
      ['ong-lai', 'curious'],
    ],
    grants: ['tale-lai'],
  },
  {
    id: 'tale-tu',
    by: ['bac-tu'],
    after: ['tale-lai'],
    lines: [
      ['bac-tu', 'annoyed'],
      ['bac-tu', 'worried'],
      ['bac-tu', 'curious'],
    ],
    grants: ['tale-tu'],
  },
  { id: 'bac-tu-tale', by: ['bac-tu'], after: ['tale-tu'], lines: [['bac-tu', 'worried']] },
  { id: 'ti-sides', by: ['ti'], since: 'story-two-sides', lines: [['ti', 'surprised']] },
  { id: 'na-sides', by: ['na'], since: 'story-two-sides', lines: [['na', 'curious']] },
  {
    id: 'mend',
    by: ['na', 'ti'],
    since: 'story-mend-photo',
    lines: [
      ['na', 'surprised'],
      ['ti', 'happy'],
      ['na', 'curious'],
      ['ti', 'happy'],
    ],
    grants: ['photo-mended'],
  },
  // --- Chapter 9: a map that children drew ---
  { id: 'ti-map', by: ['ti'], after: ['photo-mended'], lines: [['ti', 'curious']] },
  { id: 'na-map', by: ['na'], after: ['photo-mended'], lines: [['na', 'happy']] },
  { id: 'ti-box', by: ['ti'], since: 'story-box', lines: [['ti', 'surprised']] },
  { id: 'na-box', by: ['na'], since: 'story-box', lines: [['na', 'curious']] },
  {
    id: 'box-told',
    by: ['chu-bay'],
    since: 'story-box-told',
    lines: [
      ['chu-bay', 'surprised'],
      ['chu-bay', 'curious'],
      ['chu-bay', 'happy'],
    ],
    grants: ['box-told'],
  },
  // --- Chapter 10: a culprit on four paws ---
  { id: 'ti-key', by: ['ti'], since: 'story-key', lines: [['ti', 'surprised']] },
  { id: 'na-key', by: ['na'], after: ['key-found'], lines: [['na', 'happy']] },
  {
    id: 'told-tu',
    by: ['bac-tu'],
    after: ['key-found'],
    lines: [
      ['bac-tu', 'surprised'],
      ['bac-tu', 'worried'],
      ['bac-tu', 'happy'],
    ],
    grants: ['told-tu'],
  },
  { id: 'bac-tu-key', by: ['bac-tu'], after: ['told-tu'], lines: [['bac-tu', 'worried']] },
  {
    id: 'told-lai',
    by: ['ong-lai'],
    after: ['told-tu'],
    lines: [
      ['ong-lai', 'surprised'],
      ['ong-lai', 'happy'],
      ['ong-lai', 'curious'],
    ],
    grants: ['told-lai'],
  },
  // --- The ending of Part Two: a night by the river ---
  {
    id: 'lanterns',
    by: ['co-hanh'],
    since: 'story-lanterns',
    lines: [
      ['co-hanh', 'happy'],
      ['co-hanh', 'curious'],
      ['co-hanh', 'happy'],
    ],
    grants: ['lantern-taken'],
  },
  { id: 'hanh-night', by: ['co-hanh'], after: ['lantern-taken'], lines: [['co-hanh', 'happy']] },
  { id: 'bac-tu-night', by: ['bac-tu'], after: ['lantern-taken'], lines: [['bac-tu', 'worried']] },
  { id: 'ti-night', by: ['ti'], after: ['lantern-taken'], lines: [['ti', 'happy']] },
  { id: 'na-night', by: ['na'], after: ['lantern-taken'], lines: [['na', 'curious']] },
  {
    id: 'festival',
    by: ['bac-tu', 'ong-lai'],
    since: 'story-festival',
    lines: [
      ['ong-lai', 'happy'],
      ['bac-tu', 'happy'],
      ['ba-sau', 'surprised'],
      ['ti', 'surprised'],
      ['na', 'happy'],
    ],
    grants: ['box-opened'],
    event: 'festival',
  },
  { id: 'hanh-festival', by: ['co-hanh'], after: ['box-opened'], lines: [['co-hanh', 'happy']] },
  { id: 'bac-tu-festival', by: ['bac-tu'], after: ['box-opened'], lines: [['bac-tu', 'happy']] },
  { id: 'ti-festival', by: ['ti'], after: ['box-opened'], lines: [['ti', 'happy']] },
  { id: 'na-festival', by: ['na'], after: ['box-opened'], lines: [['na', 'curious']] },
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
  // --- Part Two again: what these three have to say in between, over their thanks from before ---
  { id: 'sau-corner', by: ['ba-sau'], after: ['tale-sau'], lines: [['ba-sau', 'happy']] },
  { id: 'bay-corner', by: ['chu-bay'], after: ['tale-bay'], lines: [['chu-bay', 'curious']] },
  { id: 'lai-tale', by: ['ong-lai'], after: ['tale-lai'], lines: [['ong-lai', 'annoyed']] },
  { id: 'bay-box', by: ['chu-bay'], after: ['box-told'], lines: [['chu-bay', 'happy']] },
  { id: 'lai-key', by: ['ong-lai'], after: ['told-lai'], lines: [['ong-lai', 'happy']] },
  { id: 'sau-night', by: ['ba-sau'], after: ['lantern-taken'], lines: [['ba-sau', 'happy']] },
  { id: 'bay-night', by: ['chu-bay'], after: ['lantern-taken'], lines: [['chu-bay', 'curious']] },
  { id: 'lai-night', by: ['ong-lai'], after: ['lantern-taken'], lines: [['ong-lai', 'worried']] },
  { id: 'sau-festival', by: ['ba-sau'], after: ['box-opened'], lines: [['ba-sau', 'curious']] },
  { id: 'bay-festival', by: ['chu-bay'], after: ['box-opened'], lines: [['chu-bay', 'happy']] },
  { id: 'lai-festival', by: ['ong-lai'], after: ['box-opened'], lines: [['ong-lai', 'happy']] },
  // --- At home. By day the last of these that holds, then what there is to say in the dark. ---
  {
    id: 'mother-hello',
    by: ['mother'],
    lines: [
      ['mother', 'happy'],
      ['mother', 'curious'],
      ['mother', 'happy'],
    ],
    grants: ['met-mother'],
  },
  { id: 'mother-day', by: ['mother'], after: ['met-mother'], lines: [['mother', 'happy']] },
  { id: 'mother-photo', by: ['mother'], after: ['photo-seen'], lines: [['mother', 'curious']] },
  { id: 'mother-after', by: ['mother'], after: ['box-opened'], lines: [['mother', 'happy']] },
  {
    id: 'mother-dark',
    by: ['mother'],
    after: ['met-mother'],
    dark: true,
    lines: [['mother', 'curious']],
  },
  {
    id: 'mother-list',
    by: ['mother'],
    since: 'story-photo',
    dark: true,
    lines: [['mother', 'happy']],
  },
  {
    id: 'mother-festival',
    by: ['mother'],
    after: ['lantern-taken'],
    dark: true,
    lines: [['mother', 'happy']],
  },
  {
    id: 'father-hello',
    by: ['father'],
    lines: [
      ['father', 'happy'],
      ['father', 'happy'],
    ],
    grants: ['met-father'],
  },
  { id: 'father-day', by: ['father'], after: ['met-father'], lines: [['father', 'curious']] },
  { id: 'father-after', by: ['father'], after: ['box-opened'], lines: [['father', 'happy']] },
  {
    id: 'father-dark',
    by: ['father'],
    after: ['met-father'],
    dark: true,
    lines: [['father', 'happy']],
  },
  {
    id: 'father-festival',
    by: ['father'],
    after: ['lantern-taken'],
    dark: true,
    lines: [['father', 'happy']],
  },
  // --- Called to the door at noon or in the evening: that comes first as well. ---
  { id: 'home-ti', by: ['ti'], indoors: true, lines: [['ti', 'happy']] },
  { id: 'home-na', by: ['na'], indoors: true, lines: [['na', 'happy']] },
  { id: 'home-bac-tu', by: ['bac-tu'], indoors: true, lines: [['bac-tu', 'curious']] },
  { id: 'home-co-hanh', by: ['co-hanh'], indoors: true, lines: [['co-hanh', 'happy']] },
  { id: 'home-chu-bay', by: ['chu-bay'], indoors: true, lines: [['chu-bay', 'happy']] },
  { id: 'home-ba-sau', by: ['ba-sau'], indoors: true, lines: [['ba-sau', 'surprised']] },
  { id: 'home-ong-lai', by: ['ong-lai'], indoors: true, lines: [['ong-lai', 'happy']] },
  // --- Met at the fair in the evening: as well. ---
  { id: 'fair-ti', by: ['ti'], outing: true, lines: [['ti', 'happy']] },
  { id: 'fair-na', by: ['na'], outing: true, lines: [['na', 'happy']] },
  // --- Woken up at night: the first line before whatever they have to say, both with nothing new. ---
  {
    id: 'abed-ti',
    by: ['ti'],
    abed: true,
    lines: [
      ['ti', 'curious'],
      ['ti', 'happy'],
    ],
  },
  {
    id: 'abed-na',
    by: ['na'],
    abed: true,
    lines: [
      ['na', 'worried'],
      ['na', 'happy'],
    ],
  },
  {
    id: 'abed-bac-tu',
    by: ['bac-tu'],
    abed: true,
    lines: [
      ['bac-tu', 'curious'],
      ['bac-tu', 'happy'],
    ],
  },
  {
    id: 'abed-co-hanh',
    by: ['co-hanh'],
    abed: true,
    lines: [
      ['co-hanh', 'surprised'],
      ['co-hanh', 'happy'],
    ],
  },
  {
    id: 'abed-chu-bay',
    by: ['chu-bay'],
    abed: true,
    lines: [
      ['chu-bay', 'surprised'],
      ['chu-bay', 'happy'],
    ],
  },
  {
    id: 'abed-ba-sau',
    by: ['ba-sau'],
    abed: true,
    lines: [
      ['ba-sau', 'surprised'],
      ['ba-sau', 'happy'],
    ],
  },
  {
    id: 'abed-ong-lai',
    by: ['ong-lai'],
    abed: true,
    lines: [
      ['ong-lai', 'surprised'],
      ['ong-lai', 'happy'],
    ],
  },
  {
    id: 'abed-mother',
    by: ['mother'],
    abed: true,
    lines: [
      ['mother', 'curious'],
      ['mother', 'happy'],
    ],
  },
  {
    id: 'abed-father',
    by: ['father'],
    abed: true,
    lines: [
      ['father', 'surprised'],
      ['father', 'happy'],
    ],
  },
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
