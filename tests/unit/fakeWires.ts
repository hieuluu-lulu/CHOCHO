import type { RoomHall, Visitor } from '../../src/net/RoomHall';
import type { OpenWire, WireEvents } from '../../src/net/Wire';

interface Line {
  readonly events: WireEvents;
  visitor: Visitor | null;
}

/**
 * The network between windows and the rooms, in one process: messages arrive at once and in
 * order, and the test decides when connections stand and break.
 */
export function createWires(hall: RoomHall) {
  /** Whether the server can be reached. */
  let reachable = true;
  const lines = new Set<Line>();
  /** What the rooms have still to read: nobody is answered before they have finished asking. */
  const post: (() => void)[] = [];
  let reading = false;
  const deliver = (letter: () => void): void => {
    post.push(letter);
    if (reading) return;
    reading = true;
    for (let next = post.shift(); next; next = post.shift()) next();
    reading = false;
  };
  const cut = (line: Line): void => {
    if (!lines.delete(line)) return;
    line.visitor?.gone();
    line.events.closed();
  };
  const open: OpenWire = (events) => {
    const line: Line = { events, visitor: null };
    lines.add(line);
    // A connection never stands before whoever wants it has it in hand.
    queueMicrotask(() => {
      if (!lines.has(line)) return;
      if (!reachable) {
        cut(line);
        return;
      }
      line.visitor = hall.enter(
        {
          backlog: 0,
          send: (text) => {
            if (lines.has(line)) events.received(text);
          },
          close: () => {
            cut(line);
          },
        },
        'here',
      );
      events.opened();
    });
    return {
      backlog: 0,
      get ready() {
        return line.visitor !== null && lines.has(line);
      },
      send: (text) => {
        deliver(() => {
          if (lines.has(line)) line.visitor?.receive(text);
        });
      },
      close: () => {
        cut(line);
      },
    };
  };
  return {
    open,
    get count() {
      return lines.size;
    },
    /** Every connection breaks; whether another one stands is up to `reach`. */
    breakAll: (): void => {
      for (const line of [...lines]) cut(line);
    },
    reach: (possible: boolean): void => {
      reachable = possible;
    },
  };
}
