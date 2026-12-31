import type { ChoiPhase, ChoiRole } from '../../shared/baiChoi';
import type { MatchPhase, MatchRole, MatchSide } from '../../shared/footballMatch';
import type { RaidPhase, RaidRole } from '../../shared/gardenRaid';
import type { HeistPhase, HeistPost, HeistRole } from '../../shared/sandalHeist';
import type { PackMind } from './systems/PackWatch';
import type { CourseId } from '../../shared/bikeCourses';
import type { BikePhase, BikeRole } from '../../shared/bikeRace';
import type { HidePhase, HideRole } from '../../shared/hideAndSeek';
import type { RacePhase, RaceRole, RaceSide } from '../../shared/boatRace';
import type { TugPhase, TugRole } from '../../shared/tugOfWar';
import type { ChoiCard } from '../data/choi';
import type { RunId } from '../data/collectibles';
import type { DayPart } from '../data/day';
import type { PastimeAction, PastimeId } from '../data/pastimes';
import type { Emotion, SpeakerId } from '../data/story';
import type { Cage } from '../data/livestock';
import type { Word } from '../data/words';
import type { YardBoard } from './pastimes/stock/yardDeeds';
import type { PhotoView } from './photo/PhotoView';
import type { Objective, ProgressNews } from './ProgressView';

export type { YardBoard } from './pastimes/stock/yardDeeds';
export type { PhotoFacts, PhotoPlace, PhotoView } from './photo/PhotoView';

/**
 * What the HUD shows of the play itself, besides the game's status: the second contract between
 * the game and the UI. A new object is published whenever any of it changes; times are whole
 * seconds, so that is a few times per second at most.
 */
export interface GameplayHud {
  readonly score: number;
  /** What the player has to spend, in đồng, and the fish and the garden produce they have to sell. */
  readonly money: number;
  readonly fish: number;
  readonly produce: number;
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
  /** What the player is doing besides: fishing, crossing the river, flying a kite. */
  readonly pastime: PastimeView | null;
  /** The game of trốn tìm that the player is in; null outside of one. */
  readonly game: GameBoard | null;
  /** What anh Hiệu sings for the others, while the player stands by; null out of earshot. */
  readonly verse: SungVerse | null;
  /** Whether the player sits behind a friend, on the rack of their bicycle. */
  readonly pillion: boolean;
  /** What a dog is up to with a friend who plays along; null while they are left alone. */
  readonly plight: FriendPlight | null;
  /**
   * The part of the day, and which day it is, and whether there is a fair in the evening of it;
   * null where the day stands still.
   */
  readonly time: { readonly part: DayPart; readonly day: number; readonly fair: boolean } | null;
  /** What somebody calls out to the player in passing; the same object for as long as it is said. */
  readonly word: Word | null;
  /** How full the player still is, from 0 to 1 in steps; null while there is no need to say so. */
  readonly hunger: number | null;
  /** The camera on its tripod: the player's own, or a friend's nearby; null with none about. */
  readonly photo: PhotoView | null;
  /** The back yard in which the player stands, their own or that of a friend; null anywhere else. */
  readonly yard: YardBoard | null;
  /** What is in the bamboo cage that they carry; null without one. */
  readonly cage: Cage | null;
}

/** A dog is after a friend, or has them by the shorts. */
export interface FriendPlight {
  readonly kind: 'chased' | 'bitten';
  /** The names of the two. */
  readonly dog: string;
  readonly friend: string;
}

/** How a pastime stands. The words are the UI's, found by `id` and `line`. */
export interface PastimeView {
  readonly id: PastimeId;
  readonly line: string;
  /** Whom the line is about, by name; left out where it names nobody. */
  readonly subject?: string;
  /** How many, or how high, and of how many; null where nothing is counted. */
  readonly count: number | null;
  readonly total: number | null;
  /** How full something is, from 0 to 1; null where there is nothing to fill. */
  readonly gauge: number | null;
  /** What the button that throws sandals does meanwhile; null when it does nothing. */
  readonly other: PastimeAction | null;
}

/** The rope of kéo co, as the player pulls on it: everything from their side. */
export interface RopeView {
  /** Beats that are over: with every one of them the hand on the drum goes round again. */
  readonly beat: number;
  /** How far the rope is on the player's side, from -1 to 1: there it is won. */
  readonly lead: number;
  /** How well the last pull was timed, of 100; null while there was none. */
  readonly effort: number | null;
}

/** Đua ghe, as whoever rows in one of the boats sees it. */
export interface RaceView {
  /** The beat that is on: with every one of them the ring closes again, quicker and quicker. */
  readonly beat: number;
  /** How well the last stroke was timed, of 100; null while there was none. */
  readonly effort: number | null;
  /** The boat of the player, and how much of the course it and the other one have behind them. */
  readonly side: RaceSide;
  readonly mine: number;
  readonly theirs: number;
  /** Whether all people in the boat were right on the last beat. */
  readonly together: boolean;
}

/** Đua xe đạp, as the player rides in it. Times are in hundredths of a second. */
export interface BikesView {
  readonly course: CourseId;
  /** The last seconds before the flag, down to 1, and 0 for the moment it falls; null otherwise. */
  readonly count: number | null;
  /** Whether the foot is to go down any moment now: that is what is waited for. */
  readonly steady: boolean;
  /** Which place the player is in just now, and of how many. */
  readonly place: number;
  readonly of: number;
  readonly lap: number;
  readonly laps: number;
  readonly gate: number;
  readonly gates: number;
  /** Whole seconds since the flag; null before it. */
  readonly clock: number | null;
  /** From 0 to 1, in steps. */
  readonly breath: number;
  readonly puffed: boolean;
  readonly sheltered: boolean;
  readonly off: boolean;
  /** Whether somebody is home already, so that time is running out for the others. */
  readonly closing: boolean;
  /** Their time, once they are through the ribbon; and the best they have ever had here. */
  readonly time: number | null;
  readonly best: number | null;
  /** Whether that is the one they have just ridden. */
  readonly record: boolean;
  /** Everybody still on the way, by their numbers, from the first on; the same object until then. */
  readonly order: readonly number[];
  /** Everybody who has a place, from the first on; the same object until there is another one. */
  readonly finish: readonly {
    readonly who: number;
    readonly name: string;
    readonly me: boolean;
    readonly place: number;
    /** Null for whoever was still on the way. */
    readonly time: number | null;
  }[];
}

/** The card that anh Hiệu calls: how many lines of its verse he has sung, and whether he has named it. */
export interface SungVerse {
  readonly card: ChoiCard;
  readonly sung: number;
  readonly named: boolean;
}

/** Bài chòi, as whoever sits in one of the huts sees it. */
export interface ChoiView {
  /** The card that is called; how many lines of its verse have been sung; whether it has a name. */
  readonly card: ChoiCard | null;
  readonly sung: number;
  readonly named: boolean;
  /** Who has struck for it, and whether that was before its name was said; null for nobody yet. */
  readonly struck: { readonly name: string; readonly me: boolean; readonly early: boolean } | null;
  /** The player's three cards; none while they wait for the next round. */
  readonly hand: readonly { readonly card: ChoiCard; readonly flag: boolean }[];
  /** Whether they have struck for a card that was not theirs, and have to sit still for a while. */
  readonly barred: boolean;
}

/** How a game stands that people play together, for everybody in it. */
/** Lấy lại dép, as it stands for the player. */
export interface HeistView {
  /** What the player is at; null while they are in no round. */
  readonly post: HeistPost | null;
  readonly basket: number;
  readonly goal: number;
  /** At the gate: how much the dogs want the fish, from 0 to 1 in steps; null anywhere else. */
  readonly appetite: number | null;
  /** On the bricks: how long until one can whistle again, in seconds; 0 for now, null anywhere else. */
  readonly breath: number | null;
  /** And what each of the dogs is up to: nobody else can see that. */
  readonly minds: readonly { readonly name: string; readonly mind: PackMind }[];
}

export interface GameBoard {
  readonly game: 'hide' | 'raid' | 'tug' | 'football' | 'race' | 'bikes' | 'choi' | 'heist';
  readonly phase:
    | (HidePhase | RaidPhase | TugPhase | MatchPhase | RacePhase | BikePhase)
    | (ChoiPhase | HeistPhase);
  /** Until that is over; of a football match, how long is left to play. */
  readonly seconds: number;
  /**
   * With the eyes shut: how far whoever counts has got, up to a hundred, in fives; null while they
   * are open.
   */
  readonly blind: number | null;
  readonly rope: RopeView | null;
  /** Of a football match: the goals of the reds and of the blues, and whose side the player is on. */
  readonly score?: { readonly goals: readonly [number, number]; readonly mine: MatchSide } | null;
  readonly race: RaceView | null;
  readonly bikes: BikesView | null;
  readonly choi: ChoiView | null;
  readonly heist: HeistView | null;
  readonly roster: readonly {
    readonly who: number;
    readonly name: string;
    readonly role:
      (HideRole | RaidRole | TugRole | MatchRole | RaceRole | BikeRole) | (ChoiRole | HeistRole);
    readonly points: number;
    /** Whether they play for the reds, 0, or the blues, 1; left out where that is not to be told. */
    readonly side?: MatchSide;
    /** Of bài chòi: how many flags are on their hut; left out in any other game. */
    readonly flags?: number;
    /** The player of this window. */
    readonly me: boolean;
  }[];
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
 * bicycle. `ring`: set off a dog with the bicycle's bell. `talk`: talk to somebody; `wake`: the
 * same, to whoever is in bed; `knock`: to whoever is at home behind their door. `run`: set off on a
 * run. `bell`: ring the bell at a marker of the run that is on. `hop`: get on behind a friend.
 * `borrow`: ask for a bicycle of the village, and `borrowFrom` for that of a friend. The others
 * belong to the pastimes.
 */
export type InteractionAction =
  | 'tease'
  | 'read'
  | 'close'
  | 'mount'
  | 'ring'
  | 'talk'
  | 'wake'
  | 'knock'
  | 'run'
  | 'bell'
  | 'hop'
  | 'borrow'
  | 'borrowFrom'
  | PastimeAction;

export interface InteractionPrompt {
  readonly action: InteractionAction;
  /**
   * Whom or what it is about: the name of a dog or a friend, the id of a notice, a person or a
   * run, or `bicycle`.
   */
  readonly target: string;
  /** What it costs, or brings in, in đồng; left out where no money changes hands. */
  readonly amount?: number;
}

export type ActiveEncounter =
  /** A dog is after the player, for `secondsLeft` at most. */
  | { readonly kind: 'escape'; readonly dog: string; readonly secondsLeft: number }
  /** The player runs, or rides, along the markers of a run against the clock. */
  | {
      readonly kind: 'run';
      readonly run: RunId;
      readonly secondsLeft: number;
      readonly collected: number;
      readonly total: number;
    }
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
 * player reached a safe place, a sandal took its mind off the chase, or the player fell into a
 * ditch, which is quite enough for both. `caught`: the dog got
 * there first. Following: all markers passed,
 * out of time, or the player left the village. A run: all markers passed, or out of time.
 * `forfeit`: the player went back to the spawn.
 */
export type EncounterOutcome =
  | 'escaped-tired'
  | 'escaped-lost'
  | 'escaped-outran'
  | 'escaped-safe'
  | 'escaped-distracted'
  | 'escaped-soaked'
  | 'caught'
  | 'pursuit-complete'
  | 'pursuit-timeout'
  | 'pursuit-left'
  | 'run-complete'
  | 'run-timeout'
  | 'forfeit';

export interface EncounterResult {
  readonly outcome: EncounterOutcome;
  /** The dog's name; empty after a run. */
  readonly dog: string;
  /** The run it was; null after a game with a dog. */
  readonly run: RunId | null;
  /** How well a won game was played; 0 if it was not won. */
  readonly score: number;
  /** What that added to the player's points: by how much it beat the record. */
  readonly points: number;
  /** The best score in this game, this time included; 0 if it was not won. */
  readonly best: number;
}

export const EMPTY_HUD: GameplayHud = {
  score: 0,
  money: 0,
  fish: 0,
  produce: 0,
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
  pastime: null,
  game: null,
  verse: null,
  pillion: false,
  plight: null,
  time: null,
  word: null,
  hunger: null,
  photo: null,
  yard: null,
  cage: null,
};

/** Whether an outcome is a win for the player. */
export function isSuccess(outcome: EncounterOutcome): boolean {
  switch (outcome) {
    case 'escaped-tired':
    case 'escaped-lost':
    case 'escaped-outran':
    case 'escaped-safe':
    case 'escaped-distracted':
    case 'escaped-soaked':
    case 'pursuit-complete':
    case 'run-complete':
      return true;
    case 'caught':
    case 'pursuit-timeout':
    case 'pursuit-left':
    case 'run-timeout':
    case 'forfeit':
      return false;
  }
}
