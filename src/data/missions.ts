import type { ChallengeId } from './collectibles';
import type { StoryFlag } from './storyFlags';

/**
 * Things the player has tried once, in the order in which they are suggested. The first five are
 * the controls; `ride` and `throw` are the bicycle and the sandals; `ring` is setting a dog off
 * with the bicycle's bell, and `lure` getting away from one by throwing it a sandal.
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
  | { readonly kind: 'challenge'; readonly challenge: ChallengeId; readonly score?: number };

export interface MissionDefinition {
  /** Written into saves: never rename. */
  readonly id: string;
  readonly goal: MissionGoal;
  /** Points, paid once. */
  readonly reward: number;
  /** Stays locked until this mission is complete. */
  readonly requires?: string;
}

/** In the order in which the HUD suggests them; all that are not locked can be worked on at once. */
export const MISSIONS = [
  {
    id: 'first-steps',
    goal: { kind: 'lessons', lessons: ['walk', 'look', 'sprint', 'jump', 'greet'] },
    reward: 50,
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
  { id: 'bike-and-sandals', goal: { kind: 'lessons', lessons: ['ride', 'throw'] }, reward: 50 },
  { id: 'look-around', goal: { kind: 'places', count: 4 }, reward: 50 },
  { id: 'keepsakes', goal: { kind: 'keepsakes', count: 5 }, reward: 100 },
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
    goal: { kind: 'places', count: 13 },
    reward: 100,
    requires: 'look-around',
  },
  {
    id: 'collector',
    goal: { kind: 'keepsakes', count: 10 },
    reward: 200,
    requires: 'keepsakes',
  },
] as const satisfies readonly MissionDefinition[];

export type MissionId = (typeof MISSIONS)[number]['id'];
