import type { ChallengeId } from './collectibles';

/** What a newcomer learns in the first mission, in the order in which it is suggested. */
export const LESSON_IDS = ['walk', 'look', 'sprint', 'jump', 'greet'] as const;
export type LessonId = (typeof LESSON_IDS)[number];

/**
 * What a mission asks for. Everything is measured against what the save remembers, never against
 * a counter of its own, so doing the same thing twice cannot advance a mission twice.
 */
export type MissionGoal =
  /** Do each of the lessons once. */
  | { readonly kind: 'lessons' }
  | { readonly kind: 'keepsakes'; readonly count: number }
  | { readonly kind: 'places'; readonly count: number }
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
  { id: 'first-steps', goal: { kind: 'lessons' }, reward: 50 },
  { id: 'look-around', goal: { kind: 'places', count: 4 }, reward: 50 },
  { id: 'keepsakes', goal: { kind: 'keepsakes', count: 5 }, reward: 100 },
  { id: 'escape-vang', goal: { kind: 'challenge', challenge: 'vang' }, reward: 100 },
  { id: 'follow-muc', goal: { kind: 'challenge', challenge: 'muc' }, reward: 100 },
  {
    id: 'every-corner',
    goal: { kind: 'places', count: 8 },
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
