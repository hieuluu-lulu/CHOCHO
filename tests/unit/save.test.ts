import { describe, expect, it } from 'vitest';
import { DAMAGED_SAVE_KEY, SAVE_KEY, SaveStore } from '../../src/game/save/SaveStore';
import {
  currentVersion,
  EMPTY_PROGRESS,
  readSave,
  SAVE_MIGRATIONS,
  serializeSave,
  type SavedProgress,
  type SaveMigration,
} from '../../src/game/save/saveSchema';
import { createFakeStorage } from './fakeStorage';

const PROGRESS: SavedProgress = {
  discoveredCollectibleIds: ['kite', 'marbles'],
  discoveredPlaceIds: ['shop'],
  learnedLessonIds: ['walk'],
  completedMissionIds: ['first-steps'],
  bestScores: { vang: 125 },
  unlockedCosmeticIds: ['festival'],
  wornCosmeticId: 'festival',
};

describe('the save format', () => {
  it('reads back what it wrote', () => {
    expect(readSave(serializeSave(PROGRESS, 5))).toEqual({ status: 'ok', progress: PROGRESS });
    expect(JSON.parse(serializeSave(PROGRESS, 5))).toEqual({
      version: currentVersion(),
      updatedAt: 5,
      progress: PROGRESS,
    });
  });

  it('holds ids and numbers only: nothing about the person who plays', () => {
    const save = JSON.parse(serializeSave(PROGRESS, 5)) as object;
    expect(Object.keys(save).sort()).toEqual(['progress', 'updatedAt', 'version']);
    expect(Object.keys(PROGRESS).sort()).toEqual(Object.keys(EMPTY_PROGRESS).sort());
  });

  it.each([
    ['nothing', ''],
    ['half a file', serializeSave(PROGRESS, 5).slice(0, 60)],
    ['no object', '42'],
    ['a list', '[]'],
    ['null', 'null'],
    ['no version', JSON.stringify({ progress: PROGRESS })],
    ['a version that is no number', JSON.stringify({ version: '1', progress: PROGRESS })],
    ['a version there never was', JSON.stringify({ version: 0, progress: PROGRESS })],
    ['no progress', JSON.stringify({ version: 1 })],
  ])('calls a save with %s corrupt', (_, text) => {
    expect(readSave(text)).toEqual({ status: 'corrupt' });
  });

  it('keeps what is valid of a damaged save and leaves out the rest', () => {
    const damaged = {
      version: 1,
      progress: {
        ...PROGRESS,
        discoveredCollectibleIds: ['kite', 7, null, 'kite'],
        discoveredPlaceIds: 'shop',
        bestScores: { vang: 125, muc: 'many', other: -3, half: 0.5 },
        wornCosmeticId: null,
      },
    };
    expect(readSave(JSON.stringify(damaged))).toEqual({
      status: 'repaired',
      progress: {
        ...PROGRESS,
        discoveredCollectibleIds: ['kite'],
        discoveredPlaceIds: [],
        bestScores: { vang: 125 },
        wornCosmeticId: '',
      },
    });
  });

  it('does not read a save from a later version', () => {
    const later = JSON.stringify({ version: currentVersion() + 1, progress: PROGRESS });
    expect(readSave(later)).toEqual({ status: 'newer' });
  });
});

describe('migration', () => {
  // The game is at its first version, so the steps are made up; the code that runs them is the
  // one a real step will go through.
  const renameField: SaveMigration = ({ progress, ...save }) => {
    const { collectibles, ...rest } = progress as Record<string, unknown>;
    return { ...save, progress: { ...rest, discoveredCollectibleIds: collectibles } };
  };
  const addField: SaveMigration = ({ progress, ...save }) => ({
    ...save,
    progress: { ...(progress as object), wornCosmeticId: 'football' },
  });
  const steps = [renameField, addField];
  const { discoveredCollectibleIds, wornCosmeticId, ...rest } = PROGRESS;

  it('has one step for every version there has been', () => {
    expect(currentVersion()).toBe(SAVE_MIGRATIONS.length + 1);
    expect(currentVersion(steps)).toBe(3);
  });

  it('takes the oldest save through every step, in order', () => {
    const first = { version: 1, progress: { ...rest, collectibles: discoveredCollectibleIds } };
    expect(readSave(JSON.stringify(first), steps)).toEqual({
      status: 'ok',
      progress: { ...PROGRESS, wornCosmeticId: 'football' },
    });
  });

  it('takes a later save only through the steps it has not had', () => {
    const second = { version: 2, progress: { ...rest, discoveredCollectibleIds } };
    expect(readSave(JSON.stringify(second), steps)).toEqual({
      status: 'ok',
      progress: { ...PROGRESS, wornCosmeticId: 'football' },
    });
    const third = { version: 3, progress: PROGRESS };
    expect(readSave(JSON.stringify(third), steps)).toMatchObject({
      progress: { wornCosmeticId },
    });
  });

  it('calls a save corrupt that a step cannot handle', () => {
    expect(readSave(JSON.stringify({ version: 1, progress: null }), steps)).toEqual({
      status: 'corrupt',
    });
  });
});

describe('SaveStore', () => {
  it('starts empty, and gives back what was written, also to the next visit', () => {
    const { storage } = createFakeStorage();
    const store = new SaveStore(storage, () => 7);
    expect(store.load()).toEqual(EMPTY_PROGRESS);
    store.write(PROGRESS);
    expect(new SaveStore(storage).load()).toEqual(PROGRESS);
    expect(store.health).toBe('ok');
  });

  it('sets a corrupt save aside and starts from nothing', () => {
    const { storage, items } = createFakeStorage({ [SAVE_KEY]: '{"version":1,' });
    const store = new SaveStore(storage);
    expect(store.load()).toEqual(EMPTY_PROGRESS);
    expect(store.health).toBe('recovered');
    expect(items.get(DAMAGED_SAVE_KEY)).toBe('{"version":1,');
    store.write(PROGRESS);
    const next = new SaveStore(storage);
    expect(next.load()).toEqual(PROGRESS);
    expect(next.health).toBe('ok');
  });

  it('never writes over a save from a later version, until the player erases it', () => {
    const later = JSON.stringify({ version: 99, progress: {} });
    const { storage, items } = createFakeStorage({ [SAVE_KEY]: later });
    const store = new SaveStore(storage);
    expect(store.load()).toEqual(EMPTY_PROGRESS);
    store.write(PROGRESS);
    expect(items.get(SAVE_KEY)).toBe(later);
    expect(store.health).toBe('newer');
    store.clear();
    expect(items.size).toBe(0);
    store.write(PROGRESS);
    expect(store.load()).toEqual(PROGRESS);
    expect(store.health).toBe('ok');
  });

  it('plays on when the browser stores nothing, and recovers when it does again', () => {
    const missing = new SaveStore(null);
    expect(missing.load()).toEqual(EMPTY_PROGRESS);
    missing.write(PROGRESS);
    missing.clear();
    expect(missing.health).toBe('unavailable');

    const { storage, state } = createFakeStorage();
    state.failing = true;
    const store = new SaveStore(storage);
    expect(store.load()).toEqual(EMPTY_PROGRESS);
    store.write(PROGRESS);
    expect(store.health).toBe('unavailable');
    state.failing = false;
    store.write(PROGRESS);
    expect(store.health).toBe('ok');
    expect(store.load()).toEqual(PROGRESS);
  });

  it('leaves nothing behind when it is cleared', () => {
    const { storage, items } = createFakeStorage({ [SAVE_KEY]: 'broken', other: 'kept' });
    const store = new SaveStore(storage);
    store.load();
    store.write(PROGRESS);
    store.clear();
    expect([...items.keys()]).toEqual(['other']);
  });
});
