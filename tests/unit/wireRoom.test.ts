// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGameStore } from '../../src/app/gameStore';
import { loadPlayerName, savePlayerName, wireRoom } from '../../src/app/wireRoom';
import { SAVE_KEY, SaveStore } from '../../src/game/save/SaveStore';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { RoomClient } from '../../src/net/RoomClient';
import { createFakeStorage } from './fakeStorage';
import { createHall } from './fakeRoom';
import { createWires } from './fakeWires';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The locks of one browser, which all its windows share. */
function createLocks() {
  const held = new Set<string>();
  return {
    held,
    request: async (
      name: string,
      _options: unknown,
      use: (lock: object | null) => Promise<void>,
    ): Promise<void> => {
      if (held.has(name)) {
        await use(null);
        return;
      }
      held.add(name);
      await use({ name });
      held.delete(name);
    },
  };
}

function setup() {
  const wires = createWires(createHall().hall);
  const { storage } = createFakeStorage();
  const openWindow = () => {
    const status = createGameStore();
    const room = new RoomClient(wires.open);
    const saves = new SaveStore(storage);
    const progress = new ProgressSystem({ store: saves });
    const stop = wireRoom({ room, status, saves });
    return { status, room, saves, progress, stop };
  };
  return { storage, openWindow };
}

describe('the room and the window it is played in', () => {
  it('knows whether somebody plays or is in a menu, and that the page is left', async () => {
    const { openWindow } = setup();
    const { room, status, stop } = openWindow();
    await room.create('Tí');
    const away = (): boolean | undefined => room.getSnapshot().members[0]?.away;
    expect(away()).toBe(true);
    status.setStatus({ phase: 'running' });
    expect(away()).toBe(false);
    status.setStatus({ phase: 'paused' });
    expect(away()).toBe(true);
    window.dispatchEvent(new Event('pagehide'));
    expect(room.getSnapshot().phase).toBe('alone');
    stop();
    status.setStatus({ phase: 'running' });
    await room.create('Tí');
    window.dispatchEvent(new Event('pagehide'));
    expect(room.getSnapshot().phase).toBe('together');
    room.leave();
  });

  it('lets only one of two windows of a browser keep the save', async () => {
    const locks = createLocks();
    vi.stubGlobal('navigator', { locks });
    const { openWindow, storage } = setup();
    const [first, second] = [openWindow(), openWindow()];
    // Alone, each saves as ever: nobody has to do with anybody.
    second.progress.learn('jump');
    expect(second.saves.health).toBe('ok');
    first.progress.learn('walk');
    await first.room.create('Tí');
    await second.room.join(first.room.getSnapshot().code ?? '', 'Na');
    await vi.waitFor(() => {
      expect(second.saves.health).toBe('elsewhere');
    });
    expect(first.saves.health).toBe('ok');
    first.progress.learn('greet');
    const kept = storage.getItem(SAVE_KEY);
    second.progress.learn('sprint');
    second.progress.reset();
    expect(storage.getItem(SAVE_KEY)).toBe(kept);
    expect(kept).toContain('greet');
    // Whoever has no save of their own is told so, once.
    expect(second.progress.getSnapshot().saving).toBe('elsewhere');
    first.stop();
    second.stop();
    await vi.waitFor(() => {
      expect(locks.held.size).toBe(0);
    });
  });

  it('remembers the name, where the browser remembers anything', () => {
    const { storage } = createFakeStorage();
    expect(loadPlayerName(storage)).toBe('');
    savePlayerName(storage, 'Bé Út');
    expect(loadPlayerName(storage)).toBe('Bé Út');
    const full = {
      getItem: () => {
        throw new Error('No');
      },
      setItem: () => {
        throw new Error('No');
      },
      removeItem: () => undefined,
    };
    savePlayerName(full, 'Tí');
    expect([loadPlayerName(full), loadPlayerName(null)]).toEqual(['', '']);
  });
});
