import type { ChallengeId, KeepsakeId, PlaceId } from '../data/collectibles';
import type { DayTurn } from '../data/day';
import type { LessonId } from '../data/missions';
import type { OutfitId } from '../data/outfits';
import type { SecretId } from '../data/secrets';
import type { StoryThingFlag } from '../data/story';
import type { WorkId } from '../data/work';

/**
 * What the player has achieved, as the journal shows it: the third contract between the game and
 * the UI. A new object is published whenever any of it changes, which is a few times a minute.
 */
export interface ProgressView {
  /** Whether anything has been done yet: then there is something to continue. */
  readonly started: boolean;
  readonly score: number;
  /** What the player has to spend, in đồng, and how many fish to sell. */
  readonly money: number;
  readonly fish: number;
  /** How much there is in the basket of what they have grown. */
  readonly produce: number;
  readonly missions: readonly MissionView[];
  /** The mission the HUD points to: the first that can be worked on. Null when all are done. */
  readonly objective: Objective | null;
  readonly keepsakes: readonly FindView<KeepsakeId>[];
  readonly places: readonly FindView<PlaceId>[];
  readonly secrets: readonly SecretView[];
  readonly records: readonly { readonly challenge: ChallengeId; readonly score: number }[];
  readonly outfits: readonly OutfitView[];
  /** The story's chapters, in order. */
  readonly story: readonly ChapterView[];
  /** What their puppy is called; null while they have none. */
  readonly puppy: string | null;
  readonly saving: SaveHealth;
}

/** `locked`: opens when the chapter before it is done. */
export interface ChapterView {
  readonly id: string;
  readonly state: 'locked' | 'active' | 'completed';
  /** How many of its missions are done. */
  readonly done: number;
  readonly total: number;
}

export type MissionState = 'locked' | 'active' | 'completed';

export interface MissionView {
  readonly id: string;
  readonly state: MissionState;
  readonly done: number;
  readonly total: number;
  readonly reward: number;
}

export interface Objective {
  readonly mission: string;
  readonly done: number;
  readonly total: number;
  /** In the first mission: what to try next. */
  readonly lesson: LessonId | null;
  /** Whether there is nothing to be done for it today: it goes on after a night's sleep. */
  readonly waits: boolean;
}

export interface FindView<Id> {
  readonly id: Id;
  readonly found: boolean;
}

/** A hidden mission. */
export interface SecretView extends FindView<SecretId> {
  /** Whether it takes a friend. */
  readonly together: boolean;
}

export interface OutfitView {
  readonly id: OutfitId;
  readonly unlocked: boolean;
  readonly worn: boolean;
  /** The mission that unlocks it. */
  readonly mission: string | null;
}

/**
 * How saving is going. `recovered`: the save was damaged and only what could be read was kept.
 * `unavailable`: the browser does not store anything. `newer`: the save comes from a later version
 * of the game and is left alone. `elsewhere`: another window of this browser plays in a room too,
 * and it is that one's progress that is kept.
 */
export type SaveHealth = 'ok' | 'recovered' | 'unavailable' | 'newer' | 'elsewhere';

/** Something to tell the player about their progress, shown for a moment. */
export type ProgressNews =
  | {
      readonly kind: 'keepsake';
      readonly id: KeepsakeId;
      readonly points: number;
      readonly found: number;
      readonly total: number;
    }
  | { readonly kind: 'place'; readonly id: PlaceId; readonly points: number }
  | { readonly kind: 'mission'; readonly id: string; readonly points: number }
  | { readonly kind: 'outfit'; readonly id: OutfitId }
  | {
      readonly kind: 'secret';
      readonly id: SecretId;
      readonly points: number;
      readonly found: number;
      readonly total: number;
    }
  /** A friend of this name has found something of the story, which counts for the player as well. */
  | { readonly kind: 'shared'; readonly name: string; readonly thing: StoryThingFlag }
  /** They were paid for something. */
  | { readonly kind: 'pay'; readonly work: WorkId; readonly amount: number }
  /** Another part of the day has begun: which, and of which day. */
  | { readonly kind: 'day'; readonly turn: DayTurn; readonly day: number }
  | { readonly kind: 'save'; readonly health: Exclude<SaveHealth, 'ok'> };
