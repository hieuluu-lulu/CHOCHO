import type { ProgressSystem } from '../game/systems/ProgressSystem';
import type { RoomClient } from '../net/RoomClient';
import type { GameStatusSource } from './gameStore';

/** Held by the one window of this browser that is in a room and keeps the progress. */
const SAVE_LOCK = 'choc-cho.save';

interface RoomSources {
  readonly room: RoomClient;
  readonly status: GameStatusSource;
  readonly saves: { yield(): void };
  readonly progress: Pick<ProgressSystem, 'subscribe' | 'puppy'>;
}

/**
 * Keeps the room up to date about the window: whether somebody plays in it, what they call their
 * puppy, and that it closes.
 * Two windows of one browser share its storage, and friends who try the game on one computer
 * have two: the one that is in a room first keeps the save, and the other leaves it alone.
 * Returns how to stop.
 */
export function wireRoom({ room, status, saves, progress }: RoomSources): () => void {
  const cleanup = new AbortController();
  const { signal } = cleanup;

  const tellPhase = (): void => {
    room.setAway(status.getSnapshot().phase !== 'running');
  };
  const stopStatus = status.subscribe(tellPhase);
  tellPhase();
  const tellPuppy = (): void => {
    room.callPuppy(progress.puppy.ownName);
  };
  const stopPuppy = progress.subscribe(tellPuppy);
  tellPuppy();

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
    stopPuppy();
    stopRoom();
  };
}
