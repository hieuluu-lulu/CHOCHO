import type { ChallengeId } from './collectibles';
import type { StoryFlag } from './storyFlags';

/**
 * Things the player has tried once, in the order in which they are suggested. The first five are
 * the controls; `ride` and `throw` are the bicycle and the sandals; `ring` is setting a dog off
 * with the bicycle's bell, and `lure` getting away from one by throwing it a sandal. The rest is
 * the life of the village: over the river, a fish on the hook, a kite up in the wind, the school's
 * drum, a plot of rice, the back of a buffalo, a goal against Bờm, a seat at a family's
 * feast, incense, a bow and an offering at the pagoda, a gift for the altar of that family,
 * what earns the money for one: fish for the market, a basket of tea, and a parcel brought; and at
 * the sea a swim, a swim ring to hang in, and a jump from the jetty. The last three are for Tết.
 */
export const LESSON_IDS = [
  'walk',
  'look',
  'sprint',
  'jump',
  'greet',
  'ride',
  'throw',
  'ring',
  'lure',
  'cross-river',
  'catch-fish',
  'fly-kite',
  'beat-drum',
  'plant-rice',
  'ride-buffalo',
  'play-football',
  'join-feast',
  'visit-pagoda',
  'bring-offering',
  'sell-fish',
  'pick-tea',
  'deliver-parcel',
  'swim',
  'float',
  'jump-in',
  'hide-and-seek',
  'raid-garden',
  'tug-of-war',
  'boat-race',
  'group-photo',
  'race-bikes',
  'play-choi',
  'sandal-heist',
  'carry-lantern',
  'raise-animals',
  'wish-new-year',
  'wrap-cake',
  'treat-lion',
] as const;
export type LessonId = (typeof LESSON_IDS)[number];

/**
 * What a mission asks for. Everything is measured against what the save remembers, never against
 * a counter of its own, so doing the same thing twice cannot advance a mission twice.
 */
export type MissionGoal =
  /** Try each of these once. */
  | { readonly kind: 'lessons'; readonly lessons: readonly LessonId[] }
  | { readonly kind: 'keepsakes'; readonly count: number }
  | { readonly kind: 'places'; readonly count: number }
  /** Something that happens in the story: all of these flags are set. */
  | { readonly kind: 'flags'; readonly flags: readonly StoryFlag[] }
  /** Win the challenge once, with at least this score if one is given. */
  | { readonly kind: 'challenge'; readonly challenge: ChallengeId; readonly score?: number }
  /** Find this many of the hidden missions. */
  | { readonly kind: 'secrets'; readonly count: number }
  /** Complete all of these other missions. */
  | { readonly kind: 'missions'; readonly missions: readonly string[] };

export interface MissionDefinition {
  /** Written into saves: never rename. */
  readonly id: string;
  readonly goal: MissionGoal;
  /** Points, paid once. */
  readonly reward: number;
  /** Stays locked until this mission, or every one of these, is complete. */
  readonly requires?: string | readonly string[];
  /** Nothing can be done for it before this has happened: a new morning, as a rule. */
  readonly awaits?: StoryFlag;
  /** Only there to be done at this time of the year; once done it is remembered all year round. */
  readonly season?: 'tet';
}

/**
 * Chapters 2 to 5 and the ending, in the order they are told. None of them asks to provoke a dog:
 * Mực only leaves paw prints, and Bông runs ahead because it likes to.
 */
const STORY_MISSIONS = [
  // Chapter 2: this lane leads to that one.
  {
    id: 'story-plan',
    goal: { kind: 'flags', flags: ['shortcuts-told'] },
    reward: 20,
    requires: ['story-return-page', 'story-meet-bac-tu'],
  },
  {
    id: 'story-shortcuts',
    goal: { kind: 'flags', flags: ['shortcut-yard', 'shortcut-house'] },
    reward: 80,
    requires: 'story-plan',
  },
  {
    id: 'story-den',
    goal: { kind: 'flags', flags: ['den-found'] },
    reward: 50,
    requires: 'story-plan',
  },
  {
    id: 'story-keepsakes',
    goal: { kind: 'keepsakes', count: 3 },
    reward: 50,
    requires: 'story-plan',
  },
  {
    id: 'story-run',
    goal: { kind: 'challenge', challenge: 'shortcut-run' },
    reward: 100,
    requires: 'story-shortcuts',
  },
  // Chapter 3: who is chasing whom?
  {
    id: 'story-dare',
    goal: { kind: 'flags', flags: ['race-agreed'] },
    reward: 20,
    requires: ['story-den', 'story-keepsakes', 'story-run'],
  },
  {
    id: 'story-follow-bong',
    goal: { kind: 'challenge', challenge: 'bong' },
    reward: 100,
    requires: 'story-dare',
  },
  {
    id: 'story-race-told',
    goal: { kind: 'flags', flags: ['race-told'] },
    reward: 50,
    requires: 'story-follow-bong',
  },
  // Chapter 4: uproar at the communal house.
  {
    id: 'story-parcel',
    goal: { kind: 'flags', flags: ['parcel-taken'] },
    reward: 20,
    requires: 'story-race-told',
  },
  {
    id: 'story-deliver',
    goal: { kind: 'flags', flags: ['parcel-delivered'] },
    reward: 50,
    requires: 'story-parcel',
  },
  {
    id: 'story-hats',
    goal: { kind: 'flags', flags: ['hat-steps', 'hat-urn', 'hat-tree'] },
    reward: 80,
    requires: 'story-deliver',
  },
  {
    id: 'story-ball',
    goal: { kind: 'flags', flags: ['ball-found'] },
    reward: 50,
    requires: 'story-deliver',
  },
  {
    id: 'story-yard-calm',
    goal: { kind: 'flags', flags: ['yard-calm'] },
    reward: 50,
    requires: ['story-hats', 'story-ball'],
  },
  // Chapter 5: before dinner time.
  {
    id: 'story-missing',
    goal: { kind: 'flags', flags: ['last-page-missing'] },
    reward: 20,
    requires: 'story-yard-calm',
  },
  {
    id: 'story-clues',
    goal: { kind: 'flags', flags: ['clue-yard', 'clue-repair', 'clue-shop'] },
    reward: 80,
    requires: 'story-missing',
  },
  {
    id: 'story-last-page',
    goal: { kind: 'flags', flags: ['page-fell', 'last-page-found'] },
    reward: 80,
    requires: 'story-clues',
  },
  {
    id: 'story-reunion',
    goal: { kind: 'flags', flags: ['list-complete'] },
    reward: 50,
    requires: 'story-last-page',
  },
  // The ending: tales at the corner of the lane.
  {
    id: 'story-ending',
    goal: { kind: 'flags', flags: ['list-pinned'] },
    reward: 200,
    requires: 'story-reunion',
  },
] as const satisfies readonly MissionDefinition[];

/**
 * Part Two, "Chiếc hộp bốn mươi năm": Chapters 6 to 10 and a night by the river. All of it can be
 * done alone; what lies far apart is found sooner by friends who split up.
 */
const STORY_PART_TWO = [
  // Chapter 6: a photograph behind the list.
  {
    id: 'story-photo',
    goal: { kind: 'flags', flags: ['photo-noticed', 'photo-seen'] },
    reward: 40,
    requires: 'story-ending',
    awaits: 'morning-after-list',
  },
  {
    id: 'story-photo-ask',
    goal: { kind: 'flags', flags: ['photo-asked'] },
    reward: 20,
    requires: 'story-photo',
  },
  // Chapter 7: the two at the market.
  {
    id: 'story-market-tales',
    goal: { kind: 'flags', flags: ['tale-sau', 'tale-bay'] },
    reward: 40,
    requires: 'story-photo-ask',
  },
  {
    id: 'story-corners',
    goal: { kind: 'flags', flags: ['corner-school', 'corner-bridge'] },
    reward: 80,
    requires: 'story-market-tales',
  },
  // Chapter 8: two sides of a river.
  {
    id: 'story-two-sides',
    goal: { kind: 'flags', flags: ['tale-lai', 'tale-tu'] },
    reward: 60,
    requires: 'story-corners',
  },
  {
    id: 'story-mend-photo',
    goal: { kind: 'flags', flags: ['photo-mended'] },
    reward: 40,
    requires: 'story-two-sides',
  },
  // Chapter 9: a map that children drew.
  {
    id: 'story-carvings',
    goal: { kind: 'flags', flags: ['carving-pagoda', 'carving-egrets', 'carving-lighthouse'] },
    reward: 120,
    requires: 'story-mend-photo',
  },
  {
    id: 'story-box',
    goal: { kind: 'flags', flags: ['box-found'] },
    reward: 80,
    requires: 'story-carvings',
  },
  {
    id: 'story-box-told',
    goal: { kind: 'flags', flags: ['box-told'] },
    reward: 20,
    requires: 'story-box',
  },
  // Chapter 10: a culprit on four paws.
  {
    id: 'story-key',
    goal: { kind: 'flags', flags: ['key-found'] },
    reward: 60,
    requires: 'story-box-told',
  },
  {
    id: 'story-make-up',
    goal: { kind: 'flags', flags: ['told-tu', 'told-lai'] },
    reward: 80,
    requires: 'story-key',
  },
  // The ending: a night by the river.
  {
    id: 'story-lanterns',
    goal: { kind: 'flags', flags: ['lantern-taken'] },
    reward: 20,
    requires: 'story-make-up',
  },
  {
    id: 'story-lamps',
    goal: { kind: 'flags', flags: ['lamp-gate', 'lamp-garden', 'lamp-meadow', 'lamp-landing'] },
    reward: 80,
    requires: 'story-lanterns',
  },
  {
    id: 'story-festival',
    goal: { kind: 'flags', flags: ['box-opened'] },
    reward: 250,
    requires: 'story-lamps',
  },
] as const satisfies readonly MissionDefinition[];

/** In the order in which the HUD suggests them; all that are not locked can be worked on at once. */
export const MISSIONS = [
  {
    id: 'first-steps',
    goal: { kind: 'lessons', lessons: ['walk', 'look', 'sprint', 'jump', 'greet'] },
    reward: 50,
  },
  // Before anything else while there is time for it: in two weeks it is over.
  {
    id: 'new-year',
    goal: { kind: 'lessons', lessons: ['wish-new-year', 'wrap-cake', 'treat-lion'] },
    reward: 100,
    season: 'tet',
  },
  // The story, in the order it is told: the prologue's meeting, then Chapter 1.
  { id: 'story-meet-friends', goal: { kind: 'flags', flags: ['met-friends'] }, reward: 50 },
  {
    id: 'story-find-page',
    goal: { kind: 'flags', flags: ['page-found'] },
    reward: 50,
    requires: 'story-meet-friends',
  },
  {
    id: 'story-return-page',
    goal: { kind: 'flags', flags: ['page-returned'] },
    reward: 100,
    requires: 'story-find-page',
  },
  {
    id: 'story-meet-bac-tu',
    goal: { kind: 'flags', flags: ['met-bac-tu'] },
    reward: 20,
    requires: 'story-meet-friends',
  },
  // The way to the market and to the river is long: first the bicycle.
  { id: 'bike-and-sandals', goal: { kind: 'lessons', lessons: ['ride', 'throw'] }, reward: 50 },
  ...STORY_MISSIONS,
  ...STORY_PART_TWO,
  // Beside the story, in any order.
  { id: 'over-the-river', goal: { kind: 'lessons', lessons: ['cross-river'] }, reward: 50 },
  {
    id: 'family-feast',
    goal: { kind: 'lessons', lessons: ['bring-offering', 'join-feast'] },
    reward: 100,
    requires: 'over-the-river',
  },
  {
    id: 'village-day',
    goal: {
      kind: 'lessons',
      lessons: ['catch-fish', 'fly-kite', 'beat-drum', 'plant-rice', 'ride-buffalo'],
    },
    reward: 150,
  },
  {
    id: 'village-jobs',
    goal: { kind: 'lessons', lessons: ['deliver-parcel', 'sell-fish', 'pick-tea'] },
    reward: 100,
  },
  { id: 'football', goal: { kind: 'lessons', lessons: ['play-football'] }, reward: 50 },
  { id: 'hide-and-seek', goal: { kind: 'lessons', lessons: ['hide-and-seek'] }, reward: 50 },
  { id: 'garden-raid', goal: { kind: 'lessons', lessons: ['raid-garden'] }, reward: 50 },
  { id: 'tug-of-war', goal: { kind: 'lessons', lessons: ['tug-of-war'] }, reward: 50 },
  { id: 'boat-race', goal: { kind: 'lessons', lessons: ['boat-race'] }, reward: 50 },
  { id: 'group-photo', goal: { kind: 'lessons', lessons: ['group-photo'] }, reward: 30 },
  { id: 'bike-race', goal: { kind: 'lessons', lessons: ['race-bikes'] }, reward: 40 },
  { id: 'bai-choi', goal: { kind: 'lessons', lessons: ['play-choi'] }, reward: 50 },
  { id: 'lay-lai-dep', goal: { kind: 'lessons', lessons: ['sandal-heist'] }, reward: 50 },
  { id: 'nuoi-trong-san', goal: { kind: 'lessons', lessons: ['raise-animals'] }, reward: 50 },
  { id: 'lantern-parade', goal: { kind: 'lessons', lessons: ['carry-lantern'] }, reward: 50 },
  { id: 'pagoda-visit', goal: { kind: 'lessons', lessons: ['visit-pagoda'] }, reward: 50 },
  {
    id: 'beach-day',
    goal: { kind: 'lessons', lessons: ['swim', 'float', 'jump-in'] },
    reward: 100,
  },
  { id: 'village-loop', goal: { kind: 'challenge', challenge: 'village-loop' }, reward: 100 },
  { id: 'look-around', goal: { kind: 'places', count: 4 }, reward: 50 },
  { id: 'keepsakes', goal: { kind: 'keepsakes', count: 5 }, reward: 100 },
  { id: 'bell-ride', goal: { kind: 'challenge', challenge: 'bell-ride' }, reward: 100 },
  {
    id: 'snack-delivery',
    goal: { kind: 'flags', flags: ['snack-taken', 'snack-delivered'] },
    reward: 100,
  },
  { id: 'escape-vang', goal: { kind: 'challenge', challenge: 'vang' }, reward: 100 },
  { id: 'follow-muc', goal: { kind: 'challenge', challenge: 'muc' }, reward: 100 },
  { id: 'escape-u', goal: { kind: 'challenge', challenge: 'u' }, reward: 100 },
  { id: 'follow-bong', goal: { kind: 'challenge', challenge: 'bong' }, reward: 100 },
  {
    id: 'mischief',
    goal: { kind: 'lessons', lessons: ['ring', 'lure'] },
    reward: 100,
    requires: 'bike-and-sandals',
  },
  {
    id: 'every-corner',
    goal: { kind: 'places', count: 30 },
    reward: 100,
    requires: 'look-around',
  },
  {
    id: 'collector',
    goal: { kind: 'keepsakes', count: 16 },
    reward: 200,
    requires: 'keepsakes',
  },
  // The badge: every favour done, every keepsake and every place found. No dog need be teased.
  {
    id: 'best-friend',
    goal: {
      kind: 'missions',
      missions: ['story-ending', 'bell-ride', 'snack-delivery', 'every-corner', 'collector'],
    },
    reward: 300,
    requires: 'story-ending',
  },
  // The hidden missions. Both can be done alone: there are more of them than need a friend.
  { id: 'old-list', goal: { kind: 'secrets', count: 5 }, reward: 100 },
  {
    id: 'old-list-long',
    goal: { kind: 'secrets', count: 12 },
    reward: 250,
    requires: 'old-list',
  },
] as const satisfies readonly MissionDefinition[];

export type MissionId = (typeof MISSIONS)[number]['id'];
