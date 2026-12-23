import type { KeyValueStorage } from '../../src/game/save/SaveStore';

/** A browser storage in memory that can be made to fail as a full or blocked one does. */
export function createFakeStorage(initial: Readonly<Record<string, string>> = {}) {
  const items = new Map(Object.entries(initial));
  const state = { failing: false };
  const attempt = <T>(action: () => T): T => {
    if (state.failing) throw new DOMException('blocked', 'QuotaExceededError');
    return action();
  };
  const storage: KeyValueStorage = {
    getItem: (key) => attempt(() => items.get(key) ?? null),
    setItem: (key, value) => {
      attempt(() => items.set(key, value));
    },
    removeItem: (key) => {
      attempt(() => items.delete(key));
    },
  };
  return { storage, items, state };
}
