import type { RoomHall, Visitor } from '../../src/net/RoomHall';
import type { OpenWire, WireEvents } from '../../src/net/Wire';

interface Letter {
  readonly due: number;
  readonly deliver: () => void;
}

interface Line {
  readonly events: WireEvents;
  visitor: Visitor | null;
  /** When the last letter is due, each way: none overtakes another. */
  there: number;
  back: number;
}

/**
 * The network between windows and the rooms, as it is over a distance: every message takes the time
 * that `delay` says, in seconds, and they arrive in order. The test lets the time pass.
 */
export function createSlowWires(hall: RoomHall) {
  let now = 0;
  const letters: Letter[] = [];
  /** Bytes that rooms have sent to windows, and windows to rooms, and how many messages. */
  const sent = { down: 0, up: 0, messages: 0, longest: 0 };
  const post = (due: number, deliver: () => void): void => {
    letters.push({ due, deliver });
  };
  const weigh = (text: string): number => {
    const bytes = new TextEncoder().encode(text).length;
    sent.messages += 1;
    sent.longest = Math.max(sent.longest, bytes);
    return bytes;
  };
  /** A window that is `delay()` seconds away from the room, one way. */
  const openAt =
    (delay: () => number): OpenWire =>
    (events) => {
      const line: Line = { events, visitor: null, there: 0, back: 0 };
      let open = true;
      const end = (): void => {
        if (!open) return;
        open = false;
        line.visitor?.gone();
        events.closed();
      };
      queueMicrotask(() => {
        if (!open) return;
        line.visitor = hall.enter(
          {
            backlog: 0,
            send: (text) => {
              sent.down += weigh(text);
              line.back = Math.max(line.back, now + delay());
              post(line.back, () => {
                if (open) events.received(text);
              });
            },
            close: end,
          },
          'here',
        );
        events.opened();
      });
      return {
        backlog: 0,
        get ready() {
          return line.visitor !== null && open;
        },
        send: (text) => {
          sent.up += weigh(text);
          line.there = Math.max(line.there, now + delay());
          post(line.there, () => {
            if (open) line.visitor?.receive(text);
          });
        },
        close: end,
      };
    };
  /** So much time passes, and what is due by then arrives. */
  const pass = (seconds: number): void => {
    now += seconds;
    for (;;) {
      let next = -1;
      letters.forEach(({ due }, index) => {
        if (due <= now + 1e-9 && (next < 0 || due < (letters[next]?.due ?? 0))) next = index;
      });
      if (next < 0) return;
      const [letter] = letters.splice(next, 1);
      letter?.deliver();
    }
  };
  return { openAt, pass, sent };
}
