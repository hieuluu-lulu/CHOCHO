import type { ClaimEvents, Switchboard } from '../../src/net/Switchboard';
import type { LineEvents, Wire } from '../../src/net/Wire';

/** One end of a line between two windows. */
interface End {
  readonly events: LineEvents;
  other: End | null;
}

/**
 * An exchange and the lines between windows, in one process. Everything takes a moment, as it
 * does in the world, and the test decides who can reach whom.
 */
export function createExchange() {
  const numbers = new Map<string, ClaimEvents>();
  const lines = new Set<End>();
  /** Whether the exchange answers, and whether networks let windows through to each other. */
  const state = { answers: true, open: true, claims: 0, calls: 0 };
  let windows = 0;

  const later = (then: () => void): void => {
    setTimeout(then, 5);
  };
  const cut = (end: End): void => {
    for (const one of [end, end.other]) {
      if (one && lines.delete(one)) later(one.events.closed);
    }
  };
  const wireOf = (end: End): Wire => ({
    backlog: 0,
    get ready() {
      return lines.has(end);
    },
    send: (text) => {
      const { other } = end;
      later(() => {
        if (other && lines.has(other)) other.events.received(text);
      });
    },
    close: () => {
      later(() => {
        cut(end);
      });
    },
  });
  const ask = async (): Promise<void> => {
    await new Promise<void>((done) => {
      later(done);
    });
    if (!state.answers) throw new Error('The exchange does not answer');
  };

  const createSwitchboard = (): Switchboard => {
    const address = `window-${String((windows += 1))}`;
    return {
      claim: async (number, events) => {
        await ask();
        state.claims += 1;
        if (numbers.has(number)) return null;
        numbers.set(number, events);
        return {
          release: () => {
            if (numbers.get(number) === events) numbers.delete(number);
          },
        };
      },
      dial: async (number, events) => {
        await ask();
        state.calls += 1;
        const answers = numbers.get(number);
        if (!answers) return 'absent';
        if (!state.open) return 'blocked';
        const heard: { by: LineEvents | null } = { by: null };
        const here: End = { events, other: null };
        const there: End = {
          other: here,
          events: {
            received: (text) => heard.by?.received(text),
            closed: () => heard.by?.closed(),
          },
        };
        here.other = there;
        lines.add(here).add(there);
        heard.by = answers.called(wireOf(there), address);
        return wireOf(here);
      },
    };
  };
  return {
    createSwitchboard,
    state,
    numbers,
    /** Every line between two windows breaks, without a word. */
    breakAll: (): void => {
      for (const end of [...lines]) cut(end);
    },
    /** Somebody else gets the number, e.g. since the exchange has forgotten who had it. */
    lose: (number: string): void => {
      const events = numbers.get(number);
      numbers.delete(number);
      events?.lost();
    },
  };
}
