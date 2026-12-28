import { randomInt, randomUUID } from 'node:crypto';
import type { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { MESSAGE_LIMIT, ROOM_PATH } from '../shared/protocol.ts';
import { RoomHall } from './RoomHall.ts';

/** How often unused rooms are looked for, and how often every window is asked if it is there. */
const SWEEP_INTERVAL = 5000;
const PING_INTERVAL = 10_000;
/** How finely the server measures the time of the games that it keeps. */
const TICK_INTERVAL = 200;

export interface RoomsOptions {
  /** Pages from elsewhere that may come in too, as `https://game.example`. */
  readonly origins?: readonly string[];
}

/**
 * Lets the windows of a game meet in rooms on an HTTP server, as a rule the one that also hands
 * out the game: it answers WebSockets on `ROOM_PATH` and leaves everything else alone. Returns how
 * to stop, which also happens when the server closes.
 */
export function attachRooms(host: EventEmitter, { origins = [] }: RoomsOptions = {}): () => void {
  const hall = new RoomHall({
    now: () => performance.now() / 1000,
    pick: (below) => randomInt(below),
    createToken: () => randomUUID(),
  });
  const sockets = new WebSocketServer({ noServer: true, maxPayload: MESSAGE_LIMIT });
  /** Who has answered since they were last asked. */
  const alive = new WeakSet<WebSocket>();

  sockets.on('connection', (socket: WebSocket, request: IncomingMessage) => {
    const visitor = hall.enter(
      {
        send: (text) => {
          if (socket.readyState === socket.OPEN) socket.send(text);
        },
        close: () => {
          socket.close();
        },
        get backlog() {
          return socket.bufferedAmount;
        },
      },
      request.socket.remoteAddress ?? '',
    );
    alive.add(socket);
    socket.on('pong', () => alive.add(socket));
    socket.on('message', (data, isBinary) => {
      // Only text is spoken here, and `ws` hands over text as one buffer.
      if (!isBinary && Buffer.isBuffer(data)) visitor.receive(data.toString('utf8'));
    });
    socket.on('close', () => {
      visitor.gone();
    });
    // A broken connection also closes, which is all there is to know about it.
    socket.on('error', () => {
      socket.terminate();
    });
  });

  const onUpgrade = (request: IncomingMessage, stream: Duplex, head: Buffer): void => {
    // Node listens no longer by now, and an error that nobody hears of ends the whole process.
    stream.on('error', () => {
      stream.destroy();
    });
    if (pathOf(request) !== ROOM_PATH) {
      // Vite's updates come over a socket of their own. With nobody else to answer, nobody would.
      if (host.listenerCount('upgrade') === 1) stream.destroy();
      return;
    }
    if (!isOwnPage(request) && !origins.includes(request.headers.origin ?? '')) {
      // Whoever is refused does not keep the connection either.
      stream.once('finish', () => {
        stream.destroy();
      });
      stream.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, stream, head, (socket) => {
      sockets.emit('connection', socket, request);
    });
  };
  host.on('upgrade', onUpgrade);

  const sweeping = setInterval(() => {
    hall.sweep();
  }, SWEEP_INTERVAL);
  const pinging = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!alive.has(socket)) socket.terminate();
      alive.delete(socket);
      if (socket.readyState === socket.OPEN) socket.ping();
    }
  }, PING_INTERVAL);
  let before = performance.now();
  const ticking = setInterval(() => {
    const now = performance.now();
    hall.tick((now - before) / 1000);
    before = now;
  }, TICK_INTERVAL);
  // Rooms are no reason to keep a server going.
  sweeping.unref();
  pinging.unref();
  ticking.unref();

  let stopped = false;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    clearInterval(sweeping);
    clearInterval(pinging);
    clearInterval(ticking);
    host.off('upgrade', onUpgrade);
    hall.close();
    for (const socket of sockets.clients) socket.terminate();
    sockets.close();
  };
  host.on('close', stop);
  return stop;
}

function pathOf({ url = '' }: IncomingMessage): string {
  return url.split('?', 1)[0] ?? '';
}

/** Whether a page of this very server asks. Pages of others have no business in its rooms. */
function isOwnPage({ headers }: IncomingMessage): boolean {
  const { origin, host } = headers;
  if (origin === undefined || host === undefined) return false;
  return URL.canParse(origin) && new URL(origin).host === host;
}
