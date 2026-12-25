import { createRoomServer, readOrigins } from './roomServer.ts';

/** `npm run rooms`: the rooms by themselves. See "Playing together" in `docs/07_DEPLOYMENT.md`. */
const { PORT = '8080', ROOMS_ORIGINS = '' } = process.env;
const origins = readOrigins(ROOMS_ORIGINS);
if (origins.length === 0) {
  process.stderr.write('ROOMS_ORIGINS has to name the pages of the game: https://game.example\n');
  process.exit(1);
}

const { server, stop } = createRoomServer(origins);
server.listen(Number(PORT), () => {
  process.stdout.write(`Rooms on port ${PORT} for ${origins.join(', ')}\n`);
});
// A host that moves the server says so first. The windows find their way back by themselves.
process.once('SIGTERM', () => {
  stop();
  server.close();
});
