import type { Refusal } from '../../shared/protocol';
import type { WireProblem } from './Wire';

/**
 * Who plays along: the contract between the room and the UI. A new object whenever something of
 * it changes, which is when people come, go or pause, never while they move.
 */
export interface CompanyView {
  /**
   * `alone`: in no room. `knocking`: on the way into one. `together`: in it. `astray`: the
   * connection broke, and is being mended while the game goes on.
   */
  readonly phase: 'alone' | 'knocking' | 'together' | 'astray';
  /** What friends type to get in; null while there is no room. */
  readonly code: string | null;
  /** Whether it is xóm chung, where strangers meet, and not a room of friends. */
  readonly open: boolean;
  /** Everybody in the room, the player of this window included, by their place in it. */
  readonly members: readonly CompanyMember[];
  /** Why the last way into a room led nowhere, or how the last one ended. */
  readonly problem: CompanyProblem | null;
  /** The last to come or go while the player was there; null if nobody has. */
  readonly news: CompanyNews | null;
  /** What was said in the room of late, the oldest first. */
  readonly lines: readonly ChatLine[];
}

/** Something that somebody said to the room. */
export interface ChatLine {
  /** Another number for every line. */
  readonly id: number;
  readonly seat: number;
  readonly name: string;
  readonly text: string;
  /** Said by the player of this window. */
  readonly me: boolean;
}

export interface CompanyNews {
  /** Another number for every piece of news. */
  readonly id: number;
  readonly kind: 'came' | 'left';
  readonly name: string;
}

export interface CompanyMember {
  readonly seat: number;
  readonly name: string;
  /** In the menu, or out of reach for the moment. */
  readonly away: boolean;
  /** The player of this window. */
  readonly me: boolean;
}

/** Turned away, or not even that far. `lost`: the connection broke, and could not be mended. */
export type CompanyProblem = Refusal | WireProblem | 'lost';

export const NO_COMPANY: CompanyView = {
  phase: 'alone',
  code: null,
  open: false,
  members: [],
  problem: null,
  news: null,
  lines: [],
};
