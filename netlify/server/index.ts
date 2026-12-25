import { createRoomServer, readOrigins } from '../../server/roomServer.ts';

/**
 * The rooms on Netlify, at the address of the game itself. Netlify runs whatever server this file
 * hands over, and hands out the game's files without asking it. See `docs/07_DEPLOYMENT.md`.
 */
const { URL: site = '', DEPLOY_PRIME_URL = '', ROOMS_ORIGINS = '' } = process.env;

export default createRoomServer(readOrigins([site, DEPLOY_PRIME_URL, ROOMS_ORIGINS].join(',')))
  .server;

/** One instance: the rooms live in its memory, and friends have to reach the same one. */
export const config = { path: '/room', region: 'fra', scale: { max: 1 } };
