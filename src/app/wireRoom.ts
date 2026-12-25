import type { RoomClient, Wire, WireEvents } from '../net/RoomClient';
import type { GameStatusSource } from './gameStore';
import { roomAddress } from './roomAddress';

/** Held by the one window of this browser that is in a room and keeps the progress. */
const SAVE_LOCK = 'choc-cho.save';

interface RoomSources {
  readonly room: RoomClient;
  readonly status: GameStatusSource;
  readonly saves: { yield(): void };
}

/**
 * Rooms that nobody has used for a while may have gone to sleep. On a server of their own they
 * need up to a minute to wake up, unless the build says otherwise. In milliseconds.
 */
export const ROOM_PATIENCE =
  1000 * Number(import.meta.env.VITE_ROOMS_PATIENCE ?? (import.meta.env.VITE_ROOMS_URL ? 75 : 0));

/** A connection to the rooms. */
export function openRoomSocket({ opened, received, closed }: WireEvents): Wire {
  const socket = new WebSocket(roomAddress(import.meta.env.VITE_ROOMS_URL, window.location));
  socket.addEventListener('open', opened);
  socket.addEventListener('close', closed);
  socket.addEventListener('message', ({ data }) => {
    if (typeof data === 'string') received(data);
  });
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
}

/**
 * Keeps the room up to date about the window: whether somebody plays in it, and that it closes.
 * Two windows of one browser share its storage, and friends who try the game on one computer
 * have two: the one that is in a room first keeps the save, and the other leaves it alone.
 * Returns how to stop.
 */
export function wireRoom({ room, status, saves }: RoomSources): () => void {
  const cleanup = new AbortController();
  const { signal } = cleanup;

  const tellPhase = (): void => {
    room.setAway(status.getSnapshot().phase !== 'running');
  };
  const stopStatus = status.subscribe(tellPhase);
  tellPhase();

  window.addEventListener(
    'pagehide',
    () => {
      room.leave();
    },
    { signal },
  );

  const released = new Promise<void>((resolve) => {
    signal.addEventListener('abort', () => {
      resolve();
    });
  });
  let asked = false;
  const claimSave = (): void => {
    if (asked || room.getSnapshot().phase !== 'together' || !('locks' in navigator)) return;
    asked = true;
    navigator.locks
      .request(SAVE_LOCK, { ifAvailable: true }, async (lock) => {
        if (!lock) saves.yield();
        // Whoever has it keeps it until the page is gone.
        else await released;
      })
      // A browser that refuses locks plays on as it always has.
      .catch(() => undefined);
  };
  const stopRoom = room.subscribe(claimSave);

  return () => {
    cleanup.abort();
    stopStatus();
    stopRoom();
  };
}
