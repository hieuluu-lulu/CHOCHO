/** A connection to whoever keeps a room: another window, or this one itself. */
export interface Wire {
  /** Whether something can be sent. */
  readonly ready: boolean;
  /** Bytes that are still waiting to be sent. */
  readonly backlog: number;
  send(text: string): void;
  /** Ends it, once what was sent is on its way. */
  close(): void;
}

/**
 * Why a connection never stood. `unreachable`: nobody can be asked where the others are.
 * `blocked`: they are there, and the networks in between let nothing through.
 */
export type WireProblem = 'unreachable' | 'blocked';

/** What a connection tells of itself: something came, and it is no more. */
export interface LineEvents {
  readonly received: (text: string) => void;
  readonly closed: () => void;
}

/** And that it stands; or, when it is over, what was in the way. */
export interface WireEvents {
  readonly opened: () => void;
  readonly received: (text: string) => void;
  readonly closed: (problem?: WireProblem) => void;
}

/** Starts to connect. It may throw where that is not possible at all. */
export type OpenWire = (events: WireEvents) => Wire;
