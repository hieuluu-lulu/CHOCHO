import type { Refusal } from '../../shared/protocol';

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
  /** Everybody in the room, the player of this window included, by their place in it. */
  readonly members: readonly CompanyMember[];
  /** Why the last way into a room led nowhere, or how the last one ended. */
  readonly problem: CompanyProblem | null;
  /** The last to come or go while the player was there; null if nobody has. */
  readonly news: CompanyNews | null;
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

/** `unreachable`: there is no server that answers. `lost`: it stopped answering for good. */
export type CompanyProblem = Refusal | 'unreachable' | 'lost';

export const NO_COMPANY: CompanyView = {
  phase: 'alone',
  code: null,
  members: [],
  problem: null,
  news: null,
};
