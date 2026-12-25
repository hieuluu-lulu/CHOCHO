import { cleanName } from '../../shared/roomCode';
import type { KeyValueStorage } from '../game/save/SaveStore';
import { createValueStore, type NameSource } from './gameStore';

const NAME_KEY = 'choc-cho.name';

/** What the player is called: by everybody in the village, and by friends in a room. */
export interface NameStore extends NameSource {
  /** Another name, kept for the next visit. One with nothing left of it changes nothing. */
  readonly rename: (name: string) => void;
}

/**
 * The name is no progress: it stays when that is erased, and there is one for the story and for
 * playing together. Empty until somebody has been asked for it.
 */
export function createNameStore(storage: KeyValueStorage | null): NameStore {
  const { set, ...source } = createValueStore(load(storage));
  return {
    ...source,
    rename: (wanted) => {
      const name = cleanName(wanted);
      if (name === '' || name === source.getSnapshot()) return;
      set(name);
      try {
        storage?.setItem(NAME_KEY, name);
      } catch {
        // Then it is asked for again on the next visit.
      }
    },
  };
}

function load(storage: KeyValueStorage | null): string {
  try {
    return cleanName(storage?.getItem(NAME_KEY) ?? '');
  } catch {
    return '';
  }
}
