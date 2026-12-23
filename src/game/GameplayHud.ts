import type { Emotion, SpeakerId } from '../data/story';
import type { Objective, ProgressNews } from './ProgressView';

/**
 * What the HUD shows of the play itself, besides the game's status: the second contract between
 * the game and the UI. A new object is published whenever any of it changes; times are whole
 * seconds, so that is a few times per second at most.
 */
export interface GameplayHud {
  readonly score: number;
  readonly keepsakes: { readonly found: number; readonly total: number };
  /** The mission to point to; null when all are done. */
  readonly objective: Objective | null;
  /** Something the player has just achieved, for a moment. */
  readonly news: ProgressNews | null;
  /** What "interact" would do right now; null when nothing is in reach. */
  readonly prompt: InteractionPrompt | null;
  /** A dog that is barking its warning at the player. */
  readonly warning: DogWarning | null;
  readonly encounter: ActiveEncounter | null;
  /** How the last encounter ended, for a few seconds after it did. */
  readonly result: EncounterResult | null;
  /** Id of the notice the player is reading. */
  readonly notice: string | null;
  /** How many sandals the player has on their feet, ready to throw. */
  readonly sandals: number;
  /** Whether the player is on the bicycle. */
  readonly riding: boolean;
  /** What somebody is saying to the player; null while nobody talks. */
  readonly dialogue: DialogueView | null;
}

/** One line of a talk. The words are the UI's, found by `line`. */
export interface DialogueView {
  readonly speaker: SpeakerId;
  readonly line: string;
  readonly emotion: Emotion | null;
  /** Whether the talk ends with this line. */
  readonly last: boolean;
}

export interface DogWarning {
  /** The dog's name. */
  readonly dog: string;
  /**
   * Whether the player teased it: then it gives chase whatever they do now. A dog that warns by
   * itself lets a player go who backs off.
   */
  readonly teased: boolean;
}

/**
 * `tease`: set off a dog. `read`: read a notice; `close`: put it away again. `mount`: get onto the
 * bicycle. `ring`: set off a dog with the bicycle's bell. `talk`: talk to somebody.
 */
export type InteractionAction = 'tease' | 'read' | 'close' | 'mount' | 'ring' | 'talk';

export interface InteractionPrompt {
  readonly action: InteractionAction;
  /** Whom or what it is about: the name of a dog, the id of a notice or a person, or `bicycle`. */
  readonly target: string;
}

export type ActiveEncounter =
  /** A dog is after the player, for `secondsLeft` at most. */
  | { readonly kind: 'escape'; readonly dog: string; readonly secondsLeft: number }
  /** The player follows a dog that runs along its route markers. */
  | {
      readonly kind: 'pursuit';
      readonly dog: string;
      readonly secondsLeft: number;
      readonly collected: number;
      readonly total: number;
    };

/**
 * Getting away: the dog tired, lost the player, was left behind outside its territory, or the
 * player reached a safe place, or a sandal took its mind off the chase. `caught`: the dog got
 * there first. Following: all markers passed,
 * out of time, or the player left the village. `forfeit`: the player went back to the spawn.
 */
export type EncounterOutcome =
  | 'escaped-tired'
  | 'escaped-lost'
  | 'escaped-outran'
  | 'escaped-safe'
  | 'escaped-distracted'
  | 'caught'
  | 'pursuit-complete'
  | 'pursuit-timeout'
  | 'pursuit-left'
  | 'forfeit';

export interface EncounterResult {
  readonly outcome: EncounterOutcome;
  readonly dog: string;
  /** How well a won game was played; 0 if it was not won. */
  readonly score: number;
  /** What that added to the player's points: by how much it beat the record. */
  readonly points: number;
  /** The best score against this dog, this game included; 0 if it was not won. */
  readonly best: number;
}

export const EMPTY_HUD: GameplayHud = {
  score: 0,
  keepsakes: { found: 0, total: 0 },
  objective: null,
  news: null,
  prompt: null,
  warning: null,
  encounter: null,
  result: null,
  notice: null,
  sandals: 0,
  riding: false,
  dialogue: null,
};

/** Whether an outcome is a win for the player. */
export function isSuccess(outcome: EncounterOutcome): boolean {
  switch (outcome) {
    case 'escaped-tired':
    case 'escaped-lost':
    case 'escaped-outran':
    case 'escaped-safe':
    case 'escaped-distracted':
    case 'pursuit-complete':
      return true;
    case 'caught':
    case 'pursuit-timeout':
    case 'pursuit-left':
    case 'forfeit':
      return false;
  }
}
