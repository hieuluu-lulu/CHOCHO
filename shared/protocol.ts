import {
  readMatchRequest,
  readMatchState,
  type MatchRequest,
  type MatchState,
} from './footballMatch.ts';
import { readRaidRequest, readRaidState, type RaidRequest, type RaidState } from './gardenRaid.ts';
import { readHideRequest, readHideState, type HideRequest, type HideState } from './hideAndSeek.ts';
import {
  BOOT_TABLE,
  readBoot,
  readFrame,
  writeFrame,
  type Boot,
  type PitchFrame,
} from './pitch.ts';
import { readPhotoRequest, type PhotoRequest } from './photo.ts';
import { isWhole, type Fields } from './reading.ts';
import { readReport, writeReport, type Report } from './report.ts';
import { cleanName } from './roomCode.ts';
import { cleanSaying } from './saying.ts';
import { readChoiRequest, readChoiState, type ChoiRequest, type ChoiState } from './baiChoi.ts';
import {
  readHeistRequest,
  readHeistState,
  type HeistRequest,
  type HeistState,
} from './sandalHeist.ts';
import { readRaceRequest, readRaceState, type RaceRequest, type RaceState } from './boatRace.ts';
import { readBikeRequest, readBikeState, type BikeRequest, type BikeState } from './bikeRace.ts';
import { readTugRequest, readTugState, type TugRequest, type TugState } from './tugOfWar.ts';
import {
  CARE_COUNT,
  DAY_LENGTH,
  DOG_COUNT,
  KEPT_COUNT,
  PHRASE_COUNT,
  SEAT_COUNT,
} from './village.ts';

/**
 * What a window of the game and the one that keeps the room say to each other. Both ends read with
 * the functions below, which return null for anything that is not one of these messages: nobody
 * trusts what comes over the wire.
 */

/** Goes up whenever the messages change, so that an old page and a new one notice. */
export const PROTOCOL = 16;
/** Reports of a player's motion in a second. */
export const REPORT_RATE = 20;
/** For how long the place of somebody whose connection broke is kept, in seconds. */
export const GRACE_TIME = 30;
/** The longest message that anybody may send, in bytes. */
export const MESSAGE_LIMIT = 2560;

/**
 * Why somebody is turned away: no such room, no free place, a page of another version,
 * or too much going on.
 */
export const REFUSALS = ['no-room', 'full', 'outdated', 'busy'] as const;
export type Refusal = (typeof REFUSALS)[number];

/** Somebody in a room. Their place, from 0, says who they are for as long as they are there. */
export interface MemberInfo {
  readonly seat: number;
  readonly name: string;
  /** Not playing right now: in the menu, or their connection broke. */
  readonly away: boolean;
  /** What they call their puppy in words of their own; empty for none, or for a name on the list. */
  readonly puppy: string;
}

/** A sandal has landed here, beside a dog that is after somebody: for whoever keeps that dog. */
export interface Lure {
  readonly type: 'lure';
  readonly dog: number;
  readonly x: number;
  readonly z: number;
}

/** Somebody has looked after the animals of whoever has the place `to`; see `CARE_DEEDS`. */
export interface Care {
  readonly type: 'care';
  readonly to: number;
  readonly deed: number;
}

export type ClientMessage =
  | { readonly type: 'create'; readonly protocol: number; readonly name: string }
  | {
      readonly type: 'join';
      readonly protocol: number;
      readonly code: string;
      readonly name: string;
    }
  /** Into xóm chung, wherever most people are and there is room for one more. */
  | { readonly type: 'stroll'; readonly protocol: number; readonly name: string }
  /** Back after a broken connection, to the place that `token` proves to be theirs. */
  | {
      readonly type: 'resume';
      readonly protocol: number;
      readonly code: string;
      readonly token: string;
    }
  /** How the player looks now, and what this window keeps of the village. */
  | { readonly type: 'report'; readonly report: Report }
  /** Asks to keep a dog from now on, which nobody is busy with. */
  | { readonly type: 'take'; readonly dog: number }
  | Lure
  | Care
  /** Something to tell everybody in the room, in one's own words: among friends only. */
  | { readonly type: 'say'; readonly text: string }
  /** One of the things that can be said anywhere, by its order in `PHRASES`. */
  | { readonly type: 'phrase'; readonly phrase: number }
  /** Something about trốn tìm, hái trộm rau, kéo co and the like: the room keeps all of them. */
  | ({ readonly type: 'hide' } & HideRequest)
  | ({ readonly type: 'raid' } & RaidRequest)
  | ({ readonly type: 'tug' } & TugRequest)
  /** The same of đá banh; and there, what the ball does, or what the player has done with it. */
  | ({ readonly type: 'match' } & MatchRequest)
  | { readonly type: 'pitch'; readonly frame: PitchFrame }
  | { readonly type: 'boot'; readonly boot: Boot }
  | ({ readonly type: 'race' } & RaceRequest)
  /** Something about the camera of the player: it stands there, it is set off, it is put away. */
  | ({ readonly type: 'photo' } & PhotoRequest)
  | ({ readonly type: 'bikes' } & BikeRequest)
  | ({ readonly type: 'choi' } & ChoiRequest)
  | ({ readonly type: 'heist' } & HeistRequest)
  | { readonly type: 'away'; readonly away: boolean }
  /** What the player calls their puppy from now on; see `MemberInfo`. */
  | { readonly type: 'puppy'; readonly name: string }
  | { readonly type: 'leave' };

export type ServerMessage =
  | {
      readonly type: 'welcome';
      readonly code: string;
      readonly token: string;
      /** The place of whoever this is said to; `members` has everybody, them included. */
      readonly seat: number;
      readonly members: readonly MemberInfo[];
      readonly keepers: readonly number[];
      /** Whether it is xóm chung. If so, the time of the day there, in seconds since sunrise. */
      readonly open: boolean;
      readonly clock: number | null;
    }
  | { readonly type: 'refused'; readonly reason: Refusal }
  /** Somebody came, or something about them changed. */
  | { readonly type: 'member'; readonly member: MemberInfo }
  | { readonly type: 'left'; readonly seat: number }
  | { readonly type: 'report'; readonly seat: number; readonly report: Report }
  /** Who keeps what of the village from now on, by its order there: the places of windows. */
  | { readonly type: 'keepers'; readonly keepers: readonly number[] }
  /** Whoever has this place says something. */
  | { readonly type: 'said'; readonly seat: number; readonly text: string }
  | { readonly type: 'phrased'; readonly seat: number; readonly phrase: number }
  /** How one of the games stands; null once nobody plays it. */
  | { readonly type: 'hiding'; readonly game: HideState | null }
  | { readonly type: 'raiding'; readonly game: RaidState | null }
  | { readonly type: 'tugging'; readonly game: TugState | null }
  | { readonly type: 'matching'; readonly game: MatchState | null }
  /** The ball, from whoever's window works it out; and to that window, what somebody did with it. */
  | { readonly type: 'pitch'; readonly frame: PitchFrame }
  | { readonly type: 'boot'; readonly seat: number; readonly boot: Boot }
  | { readonly type: 'racing'; readonly game: RaceState | null }
  /** The same about the camera of whoever has this place. */
  | ({ readonly type: 'photographing'; readonly seat: number } & PhotoRequest)
  | { readonly type: 'biking'; readonly game: BikeState | null }
  | { readonly type: 'choi'; readonly game: ChoiState | null }
  | { readonly type: 'heist'; readonly game: HeistState | null }
  /** Whoever has the place `seat` has done something for the animals of this window's player. */
  | { readonly type: 'cared'; readonly seat: number; readonly deed: number }
  | Lure;

export function writeMessage(message: ClientMessage | ServerMessage): string {
  if (message.type === 'pitch')
    return JSON.stringify({ type: 'pitch', ...writeFrame(message.frame) });
  if (message.type === 'boot') {
    const { boot, ...rest } = message;
    return JSON.stringify({ ...rest, row: BOOT_TABLE.write(boot) });
  }
  if (message.type !== 'report') return JSON.stringify(message);
  const { report, ...rest } = message;
  return JSON.stringify({ ...rest, ...writeReport(report) });
}

function parse(text: string): Fields | null {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null ? (value as Fields) : null;
  } catch {
    return null;
  }
}

const isSeat = (value: unknown): value is number => isWhole(value, SEAT_COUNT);
const isPhrase = (value: unknown): value is number => isWhole(value, PHRASE_COUNT);
const isDeed = (value: unknown): value is number => isWhole(value, CARE_COUNT);
const isDog = (value: unknown): value is number => isWhole(value, DOG_COUNT);

const isHour = (value: unknown): value is number =>
  Number.isFinite(value) && (value as number) >= 0 && (value as number) < DAY_LENGTH;

function readKeepers(sent: unknown): readonly number[] | null {
  return Array.isArray(sent) && sent.length === KEPT_COUNT && sent.every(isSeat) ? sent : null;
}

/** What somebody says, as it may be shown; null if that is nothing. */
function readSaying(sent: unknown): string | null {
  return (typeof sent === 'string' && cleanSaying(sent)) || null;
}

function readLure({ dog, x, z }: Fields): Lure | null {
  if (!isDog(dog) || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  return { type: 'lure', dog, x: x as number, z: z as number };
}

export function readClientMessage(text: string): ClientMessage | null {
  const sent = parse(text);
  if (!sent) return null;
  const { type, protocol, code, name, token, away } = sent;
  switch (type) {
    case 'create':
    case 'stroll':
      if (typeof protocol !== 'number' || typeof name !== 'string') return null;
      return { type, protocol, name };
    case 'join':
      if (typeof protocol !== 'number' || typeof code !== 'string' || typeof name !== 'string')
        return null;
      return { type, protocol, code, name };
    case 'resume':
      if (typeof protocol !== 'number' || typeof code !== 'string' || typeof token !== 'string')
        return null;
      return { type, protocol, code, token };
    case 'report': {
      const report = readReport(sent);
      return report && { type, report };
    }
    case 'take':
      return isDog(sent.dog) ? { type, dog: sent.dog } : null;
    case 'lure':
      return readLure(sent);
    case 'care': {
      const { to, deed } = sent;
      return isSeat(to) && isDeed(deed) ? { type, to, deed } : null;
    }
    case 'say': {
      const text = readSaying(sent.text);
      return text === null ? null : { type, text };
    }
    case 'phrase':
      return isPhrase(sent.phrase) ? { type, phrase: sent.phrase } : null;
    case 'hide': {
      const request = readHideRequest(sent);
      return request && { type, ...request };
    }
    case 'raid': {
      const request = readRaidRequest(sent);
      return request && { type, ...request };
    }
    case 'tug': {
      const request = readTugRequest(sent);
      return request && { type, ...request };
    }
    case 'match': {
      const request = readMatchRequest(sent);
      return request && { type, ...request };
    }
    case 'pitch': {
      const frame = readFrame(sent);
      return frame && { type, frame };
    }
    case 'boot': {
      const boot = readBoot(sent);
      return boot && { type, boot };
    }
    case 'race': {
      const request = readRaceRequest(sent);
      return request && { type, ...request };
    }
    case 'photo': {
      const request = readPhotoRequest(sent);
      return request && { type, ...request };
    }
    case 'bikes': {
      const request = readBikeRequest(sent);
      return request && { type, ...request };
    }
    case 'choi': {
      const request = readChoiRequest(sent);
      return request && { type, ...request };
    }
    case 'heist': {
      const request = readHeistRequest(sent);
      return request && { type, ...request };
    }
    case 'away':
      return typeof away === 'boolean' ? { type, away } : null;
    case 'puppy':
      return typeof name === 'string' ? { type, name: cleanName(name) } : null;
    case 'leave':
      return { type };
    default:
      return null;
  }
}

function readMember(sent: unknown): MemberInfo | null {
  if (typeof sent !== 'object' || sent === null) return null;
  const { seat, name, away, puppy } = sent as Fields;
  if (!isSeat(seat) || typeof name !== 'string' || typeof away !== 'boolean') return null;
  return typeof puppy === 'string' ? { seat, name, away, puppy: cleanName(puppy) } : null;
}

export function readServerMessage(text: string): ServerMessage | null {
  const sent = parse(text);
  if (!sent) return null;
  const { type, code, token, seat } = sent;
  switch (type) {
    case 'welcome': {
      if (typeof code !== 'string' || typeof token !== 'string' || !isSeat(seat)) return null;
      if (!Array.isArray(sent.members)) return null;
      const members = sent.members.map(readMember).filter((member) => member !== null);
      const keepers = readKeepers(sent.keepers);
      if (members.length !== sent.members.length || !keepers) return null;
      const { open, clock } = sent;
      if (typeof open !== 'boolean' || !(clock === null || isHour(clock))) return null;
      return { type, code, token, seat, members, keepers, open, clock };
    }
    case 'refused': {
      const reason = REFUSALS.find((known) => known === sent.reason);
      return reason ? { type, reason } : null;
    }
    case 'member': {
      const member = readMember(sent.member);
      return member && { type, member };
    }
    case 'left':
      return isSeat(seat) ? { type, seat } : null;
    case 'report': {
      const report = readReport(sent);
      return isSeat(seat) && report ? { type, seat, report } : null;
    }
    case 'keepers': {
      const keepers = readKeepers(sent.keepers);
      return keepers && { type, keepers };
    }
    case 'cared':
      return isSeat(seat) && isDeed(sent.deed) ? { type, seat, deed: sent.deed } : null;
    case 'said': {
      const text = readSaying(sent.text);
      return isSeat(seat) && text !== null ? { type, seat, text } : null;
    }
    case 'phrased':
      return isSeat(seat) && isPhrase(sent.phrase) ? { type, seat, phrase: sent.phrase } : null;
    case 'hiding': {
      const game = readHideState(sent.game);
      return game || sent.game === null ? { type, game } : null;
    }
    case 'raiding': {
      const game = readRaidState(sent.game);
      return game || sent.game === null ? { type, game } : null;
    }
    case 'tugging': {
      const game = readTugState(sent.game);
      return game || sent.game === null ? { type, game } : null;
    }
    case 'matching': {
      const game = readMatchState(sent.game);
      return game || sent.game === null ? { type, game } : null;
    }
    case 'pitch': {
      const frame = readFrame(sent);
      return frame && { type, frame };
    }
    case 'boot': {
      const boot = readBoot(sent);
      return isSeat(seat) && boot ? { type, seat, boot } : null;
    }
    case 'racing': {
      const game = readRaceState(sent.game);
      return game || sent.game === null ? { type, game } : null;
    }
    case 'photographing': {
      const request = readPhotoRequest(sent);
      return isSeat(seat) && request ? { type, seat, ...request } : null;
    }
    case 'biking': {
      const game = readBikeState(sent.game);
      return game || sent.game === null ? { type, game } : null;
    }
    case 'choi': {
      const game = readChoiState(sent.game);
      return game || sent.game === null ? { type, game } : null;
    }
    case 'heist': {
      const game = readHeistState(sent.game);
      return game || sent.game === null ? { type, game } : null;
    }
    case 'lure':
      return readLure(sent);
    default:
      return null;
  }
}
