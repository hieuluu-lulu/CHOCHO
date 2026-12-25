import type { Plugin } from 'vite';
import { attachRooms } from './attachRooms.ts';

/**
 * Rooms to play together in, on the same address as the game: with `npm run dev` as well as with
 * `npm run preview`, so that nothing else has to be started.
 */
export function rooms(): Plugin {
  return {
    name: 'choc-cho-rooms',
    configureServer({ httpServer }) {
      if (httpServer) attachRooms(httpServer);
    },
    configurePreviewServer({ httpServer }) {
      attachRooms(httpServer);
    },
  };
}
