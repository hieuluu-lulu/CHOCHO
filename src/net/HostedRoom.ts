import { MESSAGE_LIMIT } from '../../shared/protocol';
import { pickBelow } from './numbers';
import { RoomHall } from './RoomHall';
import type { Claim } from './Switchboard';
import type { LineEvents, Wire } from './Wire';

/** How often places are looked for that nobody uses any more, in milliseconds. */
const SWEEP_INTERVAL = 5000;
/** How finely the time of the games is measured that are played in the room. */
const TICK_INTERVAL = 200;

/**
 * Seconds by the clock on the wall, which never goes back. By it xóm chung knows what time it is,
 * so that the sun stays where it is when another window goes on with the village.
 */
const wallClock = (): number => (performance.timeOrigin + performance.now()) / 1000;

const createToken = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

/**
 * A room that this window keeps for everybody in it: it runs the rules, and passes on what each
 * of them says. The player of the window is in it like the others, only with no way in between.
 * It is over as soon as that player goes, and then one of the others opens it anew.
 */
export class HostedRoom {
  readonly #hall: RoomHall;
  readonly #timers: readonly ReturnType<typeof setInterval>[];
  #claim: Claim | null = null;
  #over = false;

  constructor(code: string) {
    this.#hall = new RoomHall({
      now: wallClock,
      pick: pickBelow,
      createToken,
      ...{ capacity: 1, code },
    });
    let before = performance.now();
    this.#timers = [
      setInterval(() => {
        this.#hall.sweep();
      }, SWEEP_INTERVAL),
      // A window in the background is woken less often, and then more time has passed.
      setInterval(() => {
        const now = performance.now();
        this.#hall.tick((now - before) / 1000);
        before = now;
      }, TICK_INTERVAL),
    ];
  }

  /** The number under which the others call. */
  answerUnder(claim: Claim): void {
    if (this.#over) claim.release();
    else this.#claim = claim;
  }

  /** The way in for the player of this window. */
  enter(events: LineEvents): Wire {
    let stands = true;
    // Nothing is answered before whoever asked has finished asking.
    const visitor = this.#hall.enter(
      {
        backlog: 0,
        send: (text) => {
          queueMicrotask(() => {
            events.received(text);
          });
        },
        close: () => {
          if (!stands) return;
          stands = false;
          queueMicrotask(events.closed);
          this.close();
        },
      },
      'here',
    );
    return {
      backlog: 0,
      get ready() {
        return stands;
      },
      send: (text) => {
        if (stands) visitor.receive(text);
      },
      close: () => {
        stands = false;
        this.close();
      },
    };
  }

  /** Another window has called. */
  welcome(line: Wire, address: string): LineEvents {
    const visitor = this.#hall.enter(line, address);
    return {
      received: (text) => {
        if (text.length > MESSAGE_LIMIT) line.close();
        else visitor.receive(text);
      },
      closed: () => {
        visitor.gone();
      },
    };
  }

  /** Everybody has to go. */
  close(): void {
    if (this.#over) return;
    this.#over = true;
    for (const timer of this.#timers) clearInterval(timer);
    this.#hall.close();
    this.#claim?.release();
  }
}
