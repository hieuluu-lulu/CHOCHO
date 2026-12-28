import type { DataConnection, Peer, PeerJSOption } from 'peerjs';
import type { Claim, ClaimEvents, Switchboard } from './Switchboard';
import type { LineEvents, Wire } from './Wire';

/** In milliseconds. */
const TIME = {
  /** For the exchange to answer, and for a way to somebody else to be found. */
  exchange: 9000,
  line: 14_000,
  /** The last words are on their way for so long before a line is closed behind them. */
  goodbye: 250,
  /** A line that has gone quiet may come back by itself. After this it is given up. */
  shaky: 4000,
  /** Whoever has lost the exchange looks for it again: without it nobody new finds them. */
  again: 2000,
} as const;

/**
 * They tell a window by which address it is seen from outside, which is all they hear of. There
 * is nobody who would pass everything on where two networks let no window through to the other.
 */
const ICE: RTCConfiguration = {
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }],
};
/** Text goes over as it is, each piece once and in order. */
const LINE = { serialization: 'raw', reliable: true } as const;

/** The exchange of PeerJS, unless the build names another one: `http://localhost:4170/signals`. */
function optionsFor(exchange: string | undefined): PeerJSOption {
  if (!exchange) return { config: ICE };
  const { hostname, port, protocol, pathname } = new URL(exchange);
  const secure = protocol === 'https:';
  return {
    config: ICE,
    host: hostname,
    port: Number(port) || (secure ? 443 : 80),
    path: pathname,
    secure,
  };
}

/** What PeerJS is fetched for. It takes the options as plain values. */
interface Registry {
  Peer: new (number: string, options: PeerJSOption) => Peer;
}

/** A number for whoever only calls others. */
const nameless = (): string =>
  `choc-cho-${Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(36)).join('')}`;

/** Wraps a line that stands. `peer` belongs to it alone, if it is given, and goes with it. */
function hold(connection: DataConnection, events: LineEvents, peer?: Peer): Wire {
  let state: 'stands' | 'closing' | 'over' = 'stands';
  let shaky: ReturnType<typeof setTimeout> | undefined;
  const end = (): void => {
    if (state === 'over') return;
    state = 'over';
    clearTimeout(shaky);
    connection.close();
    peer?.destroy();
    events.closed();
  };
  connection.on('data', (data) => {
    if (state === 'stands' && typeof data === 'string') events.received(data);
  });
  connection.on('close', end);
  connection.on('error', end);
  const way = connection.peerConnection;
  way.addEventListener('connectionstatechange', () => {
    clearTimeout(shaky);
    const { connectionState: now } = way;
    if (now === 'disconnected') shaky = setTimeout(end, TIME.shaky);
    // A line that is open already may still say that it is connecting, while it looks for a better
    // way: that is no reason to give it up.
    else if (now === 'failed' || now === 'closed') end();
  });
  return {
    get ready() {
      return state === 'stands' && connection.open;
    },
    get backlog() {
      return connection.dataChannel.bufferedAmount;
    },
    send: (text) => {
      if (state === 'stands' && connection.open) void connection.send(text);
    },
    close: () => {
      if (state !== 'stands') return;
      state = 'closing';
      setTimeout(end, TIME.goodbye);
    },
  };
}

/**
 * Finds other windows with PeerJS, and connects them directly with each other. The exchange only
 * hears who wants to talk to which number; what is said goes from window to window. PeerJS is
 * fetched when it is first needed, so that whoever plays alone loads nothing and asks nobody.
 */
export function createPeerSwitchboard(exchange?: string): Switchboard {
  const options = optionsFor(exchange);

  /** Has this window known under a number. Null if another one is. */
  const register = async (number: string): Promise<Peer | null> => {
    const { Peer: Registration }: Registry = await import('peerjs');
    const peer = new Registration(number, options);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        peer.destroy();
        reject(new Error('The exchange does not answer'));
      }, TIME.exchange);
      peer.once('open', () => {
        clearTimeout(timer);
        resolve(peer);
      });
      peer.once('error', ({ type, message }) => {
        clearTimeout(timer);
        if (type !== 'unavailable-id') reject(new Error(message));
        // After it is open this changes nothing any more.
        else resolve(null);
      });
    });
  };

  const claim = async (number: string, events: ClaimEvents): Promise<Claim | null> => {
    const peer = await register(number);
    if (!peer) return null;
    let released = false;
    peer.on('connection', (connection) => {
      const late = setTimeout(() => {
        connection.close();
      }, TIME.line);
      connection.once('open', () => {
        clearTimeout(late);
        const heard: { by: LineEvents | null } = { by: null };
        const line = hold(connection, {
          received: (text) => heard.by?.received(text),
          closed: () => heard.by?.closed(),
        });
        heard.by = events.called(line, connection.peer);
      });
    });
    const lose = (): void => {
      if (released) return;
      released = true;
      peer.destroy();
      events.lost();
    };
    // Those who are connected stay so without the exchange.
    peer.on('disconnected', () => {
      setTimeout(() => {
        if (!released && !peer.destroyed && peer.disconnected) peer.reconnect();
      }, TIME.again);
    });
    peer.on('error', ({ type }) => {
      if (type === 'unavailable-id') lose();
    });
    peer.on('close', lose);
    return {
      release: () => {
        released = true;
        // Whoever has just been told goodbye should still hear it.
        peer.disconnect();
        setTimeout(() => {
          peer.destroy();
        }, TIME.goodbye * 2);
      },
    };
  };

  const dial = async (number: string, events: LineEvents): Promise<Wire | 'absent' | 'blocked'> => {
    const peer = await register(nameless());
    if (!peer) return 'blocked';
    const connection = peer.connect(number, LINE);
    return new Promise((resolve) => {
      let settled = false;
      const settle = (outcome: 'absent' | 'blocked' | null): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (outcome) peer.destroy();
        resolve(outcome ?? hold(connection, events, peer));
      };
      const timer = setTimeout(() => {
        settle('blocked');
      }, TIME.line);
      connection.once('open', () => {
        settle(null);
      });
      connection.once('error', () => {
        settle('blocked');
      });
      connection.once('close', () => {
        settle('blocked');
      });
      peer.on('error', ({ type }) => {
        settle(type === 'peer-unavailable' ? 'absent' : 'blocked');
      });
    });
  };

  return { claim, dial };
}
