import type { MatchRequest, MatchState } from '../../shared/footballMatch';
import type { RaidRequest, RaidState } from '../../shared/gardenRaid';
import type { HideRequest, HideState } from '../../shared/hideAndSeek';
import type { CameraPose, PhotoRequest } from '../../shared/photo';
import type { Lure } from '../../shared/protocol';
import type { Boot, PitchFrame } from '../../shared/pitch';
import type { Report } from '../../shared/report';
import type { ChoiRequest, ChoiState } from '../../shared/baiChoi';
import type { HeistRequest, HeistState } from '../../shared/sandalHeist';
import type { BikeRequest, BikeState } from '../../shared/bikeRace';
import type { RaceRequest, RaceState } from '../../shared/boatRace';
import type { TugRequest, TugState } from '../../shared/tugOfWar';
import type { RemoteTrack } from './RemoteTrack';

/** Something that somebody said to the room. Another `id` for every time. */
export interface Saying {
  readonly id: number;
  readonly text: string;
}

/** What somebody has done with the football in their own window. */
export interface SentBoot {
  readonly seat: number;
  readonly boot: Boot;
}

/** What somebody has done for the animals of the player: see `CARE_DEEDS`. */
export interface CareDone {
  readonly seat: number;
  readonly deed: number;
}

/** The camera of somebody else in the room. The same object until anything about it changes. */
export interface FriendCamera {
  readonly seat: number;
  readonly pose: CameraPose;
  /** How often it has been set off since it was put there. */
  readonly snaps: number;
}

/** Somebody else in the room. The same object for as long as they are in it. */
export interface Friend {
  readonly seat: number;
  readonly name: string;
  readonly away: boolean;
  /** What they call their puppy, if that is none of the names on the list; else empty. */
  readonly puppy: string;
  readonly track: RemoteTrack;
  /** What they said last; null as long as they have said nothing. */
  readonly said: Saying | null;
}

/** What a scene needs of the room: its place, who else is there, and somewhere to report to. */
export interface Company {
  /** The place of the player of this window; null while they are in no room. */
  readonly seat: number | null;
  /** Whether it is xóm chung, where strangers meet: then the story and the home are not shared. */
  readonly open: boolean;
  /** The time of the day in xóm chung, in seconds since sunrise; null anywhere else. */
  readonly clock: number | null;
  /** Everybody else. A new list when somebody comes or goes. */
  readonly friends: readonly Friend[];
  /**
   * Who keeps what of the village, by its order there; see `shared/village`. Null while there is
   * nobody to share it with: then this window keeps everything.
   */
  readonly keepers: readonly number[] | null;
  /** What the player said last in this room; null as long as that is nothing. */
  readonly said: Saying | null;
  /** The games that are played in this room, each null for none; the room keeps them. */
  readonly hide: HideState | null;
  readonly raid: RaidState | null;
  readonly tug: TugState | null;
  readonly match: MatchState | null;
  readonly race: RaceState | null;
  readonly bikes: BikeState | null;
  readonly choi: ChoiState | null;
  readonly heist: HeistState | null;
  /** Asks the room for something in one of them. */
  askHide(request: HideRequest): void;
  askRaid(request: RaidRequest): void;
  askTug(request: TugRequest): void;
  askMatch(request: MatchRequest): void;
  /** Tells what the football does, from the window that works it out; and that one, what a player did. */
  tellPitch(frame: PitchFrame): void;
  tellBoot(boot: Boot): void;
  /** Takes what has been told of the ball since the last time; null for nothing. */
  nextFrame(): PitchFrame | null;
  nextBoot(): SentBoot | null;
  askRace(request: RaceRequest): void;
  /** The cameras of the others that stand somewhere now. A new list whenever one changes. */
  readonly cameras: readonly FriendCamera[];
  /** Tells the others what the player does with their own. */
  photograph(request: PhotoRequest): void;
  askBikes(request: BikeRequest): void;
  askChoi(request: ChoiRequest): void;
  askHeist(request: HeistRequest): void;
  /** Tells the others how the player looks now, and what becomes of what this window keeps. */
  report(report: Report): void;
  /** Asks to keep a dog that somebody else keeps. If it is to be had, `keepers` will say so. */
  take(dog: number): void;
  /** A sandal of the player has landed beside a dog that somebody else keeps. */
  lure(dog: number, x: number, z: number): void;
  /** Tells whoever has a place in the room what the player has done for their animals. */
  care(to: number, deed: number): void;
  /** Takes the next thing that a friend has done for the player's own; null for none. */
  nextCare(): CareDone | null;
  /** Takes the next sandal of a friend that has landed beside a dog kept here; null for none. */
  nextLure(): Lure | null;
}
