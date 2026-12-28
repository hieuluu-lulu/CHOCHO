import type { RaidRequest, RaidState } from '../../shared/gardenRaid';
import type { HideRequest, HideState } from '../../shared/hideAndSeek';
import type { Lure } from '../../shared/protocol';
import type { Report } from '../../shared/report';
import type { TugRequest, TugState } from '../../shared/tugOfWar';
import type { RemoteTrack } from './RemoteTrack';

/** Something that somebody said to the room. Another `id` for every time. */
export interface Saying {
  readonly id: number;
  readonly text: string;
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
  /** Asks the room for something in one of them. */
  askHide(request: HideRequest): void;
  askRaid(request: RaidRequest): void;
  askTug(request: TugRequest): void;
  /** Tells the others how the player looks now, and what becomes of what this window keeps. */
  report(report: Report): void;
  /** Asks to keep a dog that somebody else keeps. If it is to be had, `keepers` will say so. */
  take(dog: number): void;
  /** A sandal of the player has landed beside a dog that somebody else keeps. */
  lure(dog: number, x: number, z: number): void;
  /** Takes the next sandal of a friend that has landed beside a dog kept here; null for none. */
  nextLure(): Lure | null;
}
