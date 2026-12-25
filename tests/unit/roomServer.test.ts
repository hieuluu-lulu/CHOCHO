import { createServer, type Server } from 'node:http';
import { connect as dial, type AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { attachRooms } from '../../server/attachRooms';
import netlify, { config } from '../../netlify/server/index';
import { createRoomServer, readOrigins } from '../../server/roomServer';
import { MESSAGE_LIMIT, ROOM_PATH } from '../../shared/protocol';
import { RoomClient, type OpenWire } from '../../src/net/RoomClient';
import { reportWith } from './fakeRoom';

/** Real sockets on a port of this computer: the one place where the whole way is tried. */
let server: Server | null = null;
const opened: WebSocket[] = [];

async function serve(): Promise<{ readonly host: string; readonly stop: () => void }> {
  const http = createServer((_, response) => response.end('the game'));
  server = http;
  const stop = attachRooms(http);
  await new Promise<void>((listening) => http.listen(0, '127.0.0.1', listening));
  return { host: `127.0.0.1:${String((http.address() as AddressInfo).port)}`, stop };
}

afterEach(async () => {
  for (const socket of opened.splice(0)) socket.terminate();
  await new Promise<void>((closed) => {
    if (server)
      server.close(() => {
        closed();
      });
    else closed();
    server?.closeAllConnections();
    server = null;
  });
});

function connect(host: string, path = ROOM_PATH, origin = `http://${host}`): WebSocket {
  const socket = new WebSocket(`ws://${host}${path}`, { origin });
  opened.push(socket);
  return socket;
}

/** How trying to connect ends. */
function outcome(socket: WebSocket): Promise<'open' | 'refused'> {
  return new Promise((resolve) => {
    socket.on('open', () => {
      resolve('open');
    });
    socket.on('error', () => {
      resolve('refused');
    });
  });
}

const wireTo =
  (host: string, origin?: string): OpenWire =>
  (events) => {
    const socket = connect(host, ROOM_PATH, origin);
    socket.on('open', events.opened);
    socket.on('message', (data) => {
      events.received((data as Buffer).toString());
    });
    socket.on('close', events.closed);
    socket.on('error', () => undefined);
    return {
      get ready() {
        return socket.readyState === WebSocket.OPEN;
      },
      get backlog() {
        return socket.bufferedAmount;
      },
      send: (text) => {
        socket.send(text);
      },
      close: () => {
        socket.close();
      },
    };
  };

describe('the server of the rooms', () => {
  it('lets two windows meet, see each other move, and find each other again', async () => {
    const { host } = await serve();
    const [ti, na] = [new RoomClient(wireTo(host)), new RoomClient(wireTo(host))];
    expect(await ti.create('Tí')).toBe(true);
    expect(await na.join(ti.getSnapshot().code ?? '', 'Na')).toBe(true);
    na.report(reportWith({ time: 1, x: 2 }));
    await vi.waitFor(() => {
      expect(ti.friends[0]?.track.known).toBe(true);
    });

    for (const socket of opened) socket.terminate();
    await vi.waitFor(() => {
      expect(na.getSnapshot().phase).toBe('astray');
    });
    await vi.waitFor(
      () => {
        for (const client of [ti, na]) {
          expect(client.getSnapshot().phase).toBe('together');
          expect(client.friends).toHaveLength(1);
        }
      },
      { timeout: 5000 },
    );
    na.leave();
    await vi.waitFor(() => {
      expect(ti.friends).toHaveLength(0);
    });
    ti.leave();
  });

  it('serves pages of its own only, and leaves everything but the rooms alone', async () => {
    const { host } = await serve();
    expect(await (await fetch(`http://${host}/`)).text()).toBe('the game');
    expect(await outcome(connect(host))).toBe('open');
    expect(await outcome(connect(host, ROOM_PATH, 'http://elsewhere.example'))).toBe('refused');
    expect(await outcome(connect(host, ROOM_PATH, 'null'))).toBe('refused');
    // Nobody answers anything else, and nobody is left waiting for it.
    expect(await outcome(connect(host, '/other'))).toBe('refused');
    // Unless there is somebody who does, as Vite is for its own updates.
    const asked: (string | undefined)[] = [];
    server?.on('upgrade', ({ url }, stream) => {
      asked.push(url);
      if (url === '/other') stream.destroy();
    });
    expect(await outcome(connect(host, '/other'))).toBe('refused');
    expect(await outcome(connect(host))).toBe('open');
    expect(asked).toEqual(['/other', ROOM_PATH]);
  });

  it('runs by itself for the pages that it is told of, and for no others', async () => {
    const page = 'https://game.example';
    const { server: alone, stop } = createRoomServer([page]);
    server = alone;
    await new Promise<void>((listening) => alone.listen(0, '127.0.0.1', listening));
    const host = `127.0.0.1:${String((alone.address() as AddressInfo).port)}`;
    // Whoever looks after it asks whether it is well.
    expect((await fetch(`http://${host}/`)).status).toBe(200);
    expect(await outcome(connect(host, ROOM_PATH, 'https://elsewhere.example'))).toBe('refused');
    const [ti, na] = [page, page].map((origin) => new RoomClient(wireTo(host, origin))) as [
      RoomClient,
      RoomClient,
    ];
    expect(await ti.create('Tí')).toBe(true);
    expect(await na.join(ti.getSnapshot().code ?? '', 'Na')).toBe(true);
    ti.leave();
    na.leave();
    stop();
  });

  it('is handed over to Netlify as a server that nobody has started yet', async () => {
    expect([netlify.listening, config.path]).toEqual([false, ROOM_PATH]);
    server = netlify;
    await new Promise<void>((listening) => netlify.listen(0, '127.0.0.1', listening));
    const host = `127.0.0.1:${String((netlify.address() as AddressInfo).port)}`;
    expect(await outcome(connect(host))).toBe('open');
    expect(await outcome(connect(host, ROOM_PATH, 'https://elsewhere.example'))).toBe('refused');
  });

  it('reads the pages from a list, and leaves out what is no address', () => {
    expect(readOrigins(' https://a.example/ ,http://localhost:5173,, b.example')).toEqual([
      'https://a.example',
      'http://localhost:5173',
    ]);
    expect(readOrigins('')).toEqual([]);
  });

  it('is not brought down by whoever is refused and slams the door', async () => {
    const { host } = await serve();
    const [, port = ''] = host.split(':');
    const refused = new Promise<number>((resolve) => {
      server?.prependListener('upgrade', (_, stream) => {
        setImmediate(() => {
          // Without a listener an error of the connection ends the whole server.
          resolve(stream.listenerCount('error'));
        });
      });
    });
    const visitor = dial(Number(port), '127.0.0.1');
    visitor.on('error', () => undefined);
    visitor.write(
      [
        `GET ${ROOM_PATH} HTTP/1.1`,
        `Host: ${host}`,
        'Origin: https://elsewhere.example',
        'Connection: Upgrade',
        'Upgrade: websocket',
        'Sec-WebSocket-Version: 13',
        'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
        '\r\n',
      ].join('\r\n'),
    );
    const answer = new Promise<string>((resolve) => {
      visitor.once('data', (data) => {
        visitor.resetAndDestroy();
        resolve(data.toString());
      });
    });
    expect(await refused).toBeGreaterThan(0);
    expect(await answer).toContain('403');
    expect(await outcome(connect(host))).toBe('open');
  });

  it('hangs up on messages that are far too long', async () => {
    const { host } = await serve();
    const socket = connect(host);
    await outcome(socket);
    const closed = new Promise((resolve) => socket.on('close', resolve));
    socket.send('x'.repeat(MESSAGE_LIMIT + 1));
    expect(await closed).toBe(1009);
  });

  it('stops as a whole', async () => {
    const { host, stop } = await serve();
    const socket = connect(host);
    await outcome(socket);
    const closed = new Promise((resolve) => socket.on('close', resolve));
    stop();
    stop();
    await closed;
    expect(server?.listenerCount('upgrade')).toBe(0);
  });
});
