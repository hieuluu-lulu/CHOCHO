import type { LineEvents, Wire } from './Wire';

/** A number under which this window answers. */
export interface Claim {
  /** Gives it back, for somebody else to have. */
  release(): void;
}

/** What happens to somebody who answers under a number. */
export interface ClaimEvents {
  /** Another window calls: `address` tells it from others. Returns who listens to it. */
  readonly called: (line: Wire, address: string) => LineEvents;
  /** Another window answers under the number by now. */
  readonly lost: () => void;
}

/**
 * How windows find each other without a server of the game: one answers under a number that the
 * others know, and they call it. Both reject where nobody can be asked about numbers at all.
 */
export interface Switchboard {
  /** Answers under a number from now on. Null if somebody else does. */
  claim(number: string, events: ClaimEvents): Promise<Claim | null>;
  /** Calls a number. `absent`: nobody answers under it. `blocked`: there is no way to them. */
  dial(number: string, events: LineEvents): Promise<Wire | 'absent' | 'blocked'>;
}
