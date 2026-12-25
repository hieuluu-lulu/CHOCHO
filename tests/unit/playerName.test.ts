import { describe, expect, it, vi } from 'vitest';
import { createNameStore } from '../../src/app/playerName';
import { createFakeStorage } from './fakeStorage';

describe('the name of the player', () => {
  it('is empty at first, and there on the next visit', () => {
    const { storage } = createFakeStorage();
    const names = createNameStore(storage);
    const heard = vi.fn();
    names.subscribe(heard);
    expect(names.getSnapshot()).toBe('');
    names.rename('  Bé   Út ');
    expect(names.getSnapshot()).toBe('Bé Út');
    expect(createNameStore(storage).getSnapshot()).toBe('Bé Út');
    // The same again, or nothing at all, is no new name.
    names.rename('Bé Út');
    names.rename('  ');
    expect(names.getSnapshot()).toBe('Bé Út');
    expect(heard).toHaveBeenCalledOnce();
  });

  it('holds for the visit where the browser remembers nothing', () => {
    const full = {
      getItem: () => {
        throw new Error('No');
      },
      setItem: () => {
        throw new Error('No');
      },
      removeItem: () => undefined,
    };
    for (const storage of [full, null]) {
      const names = createNameStore(storage);
      expect(names.getSnapshot()).toBe('');
      names.rename('Tí');
      expect(names.getSnapshot()).toBe('Tí');
    }
  });
});
