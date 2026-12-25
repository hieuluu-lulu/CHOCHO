import { createServer, type Server } from 'node:http';
import { attachRooms } from './attachRooms.ts';

/** The pages that may use the rooms, from a list with commas: `https://a.example, https://b.example`. */
export function readOrigins(list: string): readonly string[] {
  return list
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => URL.canParse(entry))
    .map((entry) => new URL(entry).origin);
}

/** A server and how to end what goes on in its rooms, so that it can close. */
export interface RoomServer {
  readonly server: Server;
  readonly stop: () => void;
}

/** Nothing but the rooms, for games that a host without any hands out. */
export function createRoomServer(origins: readonly string[]): RoomServer {
  // Whoever looks after the server asks now and then whether it is well.
  const server = createServer((_, response) => {
    response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end('ok');
  });
  return { server, stop: attachRooms(server, { origins }) };
}
