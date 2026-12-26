import { readReport, writeReport, type Report } from './report.ts';
import { cleanSaying } from './saying.ts';
import { DOG_COUNT, KEPT_COUNT } from './village.ts';

/**
 * What a window of the game and the server of the rooms say to each other. Both ends read with
 * the functions below, which return null for anything that is not one of these messages: nobody
 * trusts what comes over the wire.
 */

/** Goes up whenever the messages change, so that an old page and a new server notice. */
export const PROTOCOL = 8;
/** Where the server of the game answers. */
export const ROOM_PATH = '/room';
/** How many can be in a room. */
export const ROOM_CAPACITY = 4;
/** Reports of a player's motion in a second. */
export const REPORT_RATE = 20;
/** For how long the place of somebody whose connection broke is kept, in seconds. */
export const GRACE_TIME = 30;
/** The longest message that anybody may send, in bytes. */
export const MESSAGE_LIMIT = 2560;

/**
 * Why the server turns somebody away: no such room, no free place, a page of another version,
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
}

/** A sandal has landed here, beside a dog that is after somebody: for whoever keeps that dog. */
export interface Lure {
  readonly type: 'lure';
  readonly dog: number;
  readonly x: number;
  readonly z: number;
}

export type ClientMessage =
  | { readonly type: 'create'; readonly protocol: number; readonly name: string }
  | {
      readonly type: 'join';
      readonly protocol: number;
      readonly code: string;
      readonly name: string;
    }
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
  /** Something to tell everybody in the room. */
  | { readonly type: 'say'; readonly text: string }
  | { readonly type: 'away'; readonly away: boolean }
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
  | Lure;

export function writeMessage(message: ClientMessage | ServerMessage): string {
  if (message.type !== 'report') return JSON.stringify(message);
  const { report, ...rest } = message;
  return JSON.stringify({ ...rest, ...writeReport(report) });
}

type Fields = Readonly<Record<string, unknown>>;

function parse(text: string): Fields | null {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null ? (value as Fields) : null;
  } catch {
    return null;
  }
}

const isSeat = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < ROOM_CAPACITY;

const isDog = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < DOG_COUNT;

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
    case 'say': {
      const text = readSaying(sent.text);
      return text === null ? null : { type, text };
    }
    case 'away':
      return typeof away === 'boolean' ? { type, away } : null;
    case 'leave':
      return { type };
    default:
      return null;
  }
}

function readMember(sent: unknown): MemberInfo | null {
  if (typeof sent !== 'object' || sent === null) return null;
  const { seat, name, away } = sent as Fields;
  if (!isSeat(seat) || typeof name !== 'string' || typeof away !== 'boolean') return null;
  return { seat, name, away };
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
      return { type, code, token, seat, members, keepers };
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
    case 'said': {
      const text = readSaying(sent.text);
      return isSeat(seat) && text !== null ? { type, seat, text } : null;
    }
    case 'lure':
      return readLure(sent);
    default:
      return null;
  }
}
