import type { SaveHealth } from '../ProgressView';
import { EMPTY_PROGRESS, readSave, serializeSave, type SavedProgress } from './saveSchema';

/** The part of `localStorage` that saving needs. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const SAVE_KEY = 'choc-cho.save';
/** A damaged save is set aside here before it is replaced. */
export const DAMAGED_SAVE_KEY = 'choc-cho.save.damaged';

/**
 * Keeps the progress in the browser's storage. No failure of the storage reaches the game: it is
 * played on without saving, and `health` says so.
 */
export class SaveStore {
  readonly #storage: KeyValueStorage | null;
  readonly #now: () => number;
  #health: SaveHealth = 'ok';

  /** `storage` is null where the browser gives no access to it. */
  constructor(storage: KeyValueStorage | null, now: () => number = Date.now) {
    this.#storage = storage;
    this.#now = now;
    if (!storage) this.#health = 'unavailable';
  }

  get health(): SaveHealth {
    return this.#health;
  }

  /** What was saved last, or empty progress if there is nothing usable. */
  load(): SavedProgress {
    const text = this.#attempt((storage) => storage.getItem(SAVE_KEY)) ?? null;
    if (text === null) return EMPTY_PROGRESS;
    const reading = readSave(text);
    if (reading.status === 'ok') return reading.progress;
    if (reading.status === 'newer') {
      this.#health = 'newer';
      return EMPTY_PROGRESS;
    }
    this.#attempt((storage) => {
      storage.setItem(DAMAGED_SAVE_KEY, text);
    });
    this.#health = 'recovered';
    return reading.status === 'repaired' ? reading.progress : EMPTY_PROGRESS;
  }

  /**
   * Leaves the save to another window of this browser from now on: with two of them writing,
   * each would undo what the other has achieved.
   */
  yield(): void {
    this.#health = 'elsewhere';
  }

  /**
   * Does nothing while a save of a later version is there, or one that is another window's: it
   * would be lost.
   */
  write(progress: SavedProgress): void {
    if (this.#health === 'newer' || this.#health === 'elsewhere') return;
    const written = this.#attempt((storage) => {
      storage.setItem(SAVE_KEY, serializeSave(progress, this.#now()));
      return true;
    });
    // It may work again, e.g. once there is room.
    if (written && this.#health === 'unavailable') this.#health = 'ok';
  }

  /** Removes everything that was ever saved, whatever version it is from. */
  clear(): void {
    if (this.#health === 'elsewhere') return;
    const cleared = this.#attempt((storage) => {
      storage.removeItem(SAVE_KEY);
      storage.removeItem(DAMAGED_SAVE_KEY);
      return true;
    });
    if (cleared) this.#health = 'ok';
  }

  /** Storage may be full, switched off or taken away at any moment, and then it throws. */
  #attempt<T>(action: (storage: KeyValueStorage) => T): T | undefined {
    if (!this.#storage) return undefined;
    try {
      return action(this.#storage);
    } catch {
      this.#health = 'unavailable';
      return undefined;
    }
  }
}
