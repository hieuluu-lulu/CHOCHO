import { ROOM_PATH } from '../../shared/protocol';
import { cleanName } from '../../shared/roomCode';
import type { KeyValueStorage } from '../game/save/SaveStore';
import type { RoomClient, Wire, WireEvents } from '../net/RoomClient';
import type { GameStatusSource } from './gameStore';

const NAME_KEY = 'choc-cho.name';
/** Held by the one window of this browser that is in a room and keeps the progress. */
const SAVE_LOCK = 'choc-cho.save';

interface RoomSources {
  readonly room: RoomClient;
  readonly status: GameStatusSource;
  readonly saves: { yield(): void };
}

/** A connection to the rooms, which are on the server that the page came from. */
export function openRoomSocket({ opened, received, closed }: WireEvents): Wire {
  const { protocol, host } = window.location;
  const socket = new WebSocket(`${protocol === 'https:' ? 'wss' : 'ws'}://${host}${ROOM_PATH}`);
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

/** The name somebody went by last time; empty if this is the first. */
export function loadPlayerName(storage: KeyValueStorage | null): string {
  try {
    return cleanName(storage?.getItem(NAME_KEY) ?? '');
  } catch {
    return '';
  }
}

export function savePlayerName(storage: KeyValueStorage | null, name: string): void {
  try {
    storage?.setItem(NAME_KEY, name);
  } catch {
    // Then it has to be typed again next time.
  }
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
