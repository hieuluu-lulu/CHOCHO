import { describe, expect, it } from 'vitest';
import { DAMAGED_SAVE_KEY, SAVE_KEY, SaveStore } from '../../src/game/save/SaveStore';
import {
  BARE_GARDEN,
  BARE_HOME,
  currentVersion,
  NO_STOCK,
  EMPTY_PROGRESS,
  EMPTY_PURSE,
  FIRST_MORNING,
  readSave,
  SAVE_MIGRATIONS,
  serializeSave,
  type SavedProgress,
  type SaveMigration,
  WILD_FARM,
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
  storyFlagIds: ['met-friends'],
  purse: {
    money: 45_000,
    fish: { ro: 2, tom: 1 },
    giftId: 'sweets',
    jobs: { planted: true, tea: 5, parcelFor: 'hall', dented: true },
  },
  foundSecretIds: ['wave-back'],
  clock: { day: 3, time: 640 },
  home: { ownedIds: ['calendar', 'television'], placed: { sideboard: 'television' } },
  garden: {
    beds: [
      { cropId: 'tomato', grown: 1, wateredOn: 3 },
      null,
      { cropId: 'spinach', grown: 0, wateredOn: 0 },
    ],
    produce: { pumpkin: 2 },
  },
  farm: {
    plots: { rice: [{ grown: 1, tendedOn: 3 }, null, { grown: null, tendedOn: 0 }] },
    produce: { greens: 4 },
  },
  puppy: {
    ...{ coatId: 'inky', nameId: 'dau', ownName: 'Đậu Đen', meals: 3, fedOn: 2, along: false },
    practice: { sit: 2, paw: 1 },
  },
  bestTimes: { hall: 5012 },
  stock: {
    pens: {
      chicken: {
        animals: [{ grown: 3, cock: false }, { grown: 1, cock: true }, null, null, null],
        ...{ fedOn: 3, eggs: 2 },
      },
      pig: { animals: [{ grown: 2, cock: false }, null], fedOn: 2, eggs: 0 },
    },
    basket: { duck: 4 },
    cage: { id: 'duck', grown: false, animals: [{ grown: 0, cock: false }] },
    ...{ brood: 0, broodSince: 0, washedOn: 2, escapedOn: 1, hatched: 2, day: 3 },
  },
};

/** A save exactly as version 1 of the game wrote it, before there was a story. */
const VERSION_1_SAVE =
  '{"version":1,"updatedAt":5,"progress":{"discoveredCollectibleIds":["kite","marbles"],' +
  '"discoveredPlaceIds":["shop"],"learnedLessonIds":["walk"],"completedMissionIds":["first-steps"],' +
  '"bestScores":{"vang":125},"unlockedCosmeticIds":["festival"],"wornCosmeticId":"festival"}}';

/** And one of version 2, from before there was money. */
const VERSION_2_SAVE = VERSION_1_SAVE.replace('"version":1', '"version":2').replace(
  '"wornCosmeticId":"festival"',
  '"wornCosmeticId":"festival","storyFlagIds":["met-friends"]',
);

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
      version: currentVersion(),
      progress: {
        ...PROGRESS,
        discoveredCollectibleIds: ['kite', 7, null, 'kite'],
        discoveredPlaceIds: 'shop',
        bestScores: { vang: 125, muc: 'many', other: -3, half: 0.5 },
        bestTimes: { hall: 5012, village: 'fast', lane: -1 },
        wornCosmeticId: null,
        storyFlagIds: { 'met-friends': true },
        purse: {
          money: -5,
          fish: { ro: 2, tre: 'a lot', chep: 0.5 },
          giftId: 7,
          jobs: { planted: 'yes', tea: -2, parcelFor: 4, dented: 1 },
        },
        clock: { day: 2, time: 99_999 },
        home: { ownedIds: ['clock', 3], placed: { wall: 'clock', bed: null } },
        garden: {
          beds: [{ cropId: 'tomato', grown: 1, wateredOn: 3 }, 'weeds', { cropId: 7 }, null],
          produce: { pumpkin: 2, stone: 'heavy' },
        },
        puppy: {
          ...{ ...PROGRESS.puppy, fedOn: 'today', along: 1, ownName: 3 },
          practice: { sit: 2, paw: -1 },
        },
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
        storyFlagIds: [],
        purse: { ...EMPTY_PURSE, fish: { ro: 2 } },
        clock: FIRST_MORNING,
        home: { ownedIds: ['clock'], placed: { wall: 'clock' } },
        garden: {
          beds: [{ cropId: 'tomato', grown: 1, wateredOn: 3 }, null, null, null],
          produce: { pumpkin: 2 },
        },
        // It is still theirs, and comes along.
        puppy: { ...PROGRESS.puppy, fedOn: 0, along: true, ownName: '', practice: { sit: 2 } },
      },
    });
    const overgrown = { version: currentVersion(), progress: { ...PROGRESS, garden: 'weeds' } };
    expect(readSave(JSON.stringify(overgrown))).toEqual({
      status: 'repaired',
      progress: { ...PROGRESS, garden: BARE_GARDEN },
    });
    const nameless = {
      version: currentVersion(),
      progress: { ...PROGRESS, puppy: { ...PROGRESS.puppy, nameId: 5 } },
    };
    expect(readSave(JSON.stringify(nameless))).toEqual({
      status: 'repaired',
      progress: { ...PROGRESS, puppy: null },
    });
    const homeless = { version: currentVersion(), progress: { ...PROGRESS, home: ['clock'] } };
    expect(readSave(JSON.stringify(homeless))).toEqual({
      status: 'repaired',
      progress: { ...PROGRESS, home: BARE_HOME },
    });
  });

  it('does not read a save from a later version', () => {
    const later = JSON.stringify({ version: currentVersion() + 1, progress: PROGRESS });
    expect(readSave(later)).toEqual({ status: 'newer' });
  });
});

describe('migration', () => {
  it('brings a save from before the story along: everything in it, and no story yet', () => {
    expect(currentVersion()).toBe(9);
    expect(readSave(VERSION_1_SAVE)).toEqual({
      status: 'ok',
      progress: {
        ...PROGRESS,
        storyFlagIds: [],
        purse: EMPTY_PURSE,
        foundSecretIds: [],
        clock: FIRST_MORNING,
        home: BARE_HOME,
        garden: BARE_GARDEN,
        puppy: null,
        farm: WILD_FARM,
        bestTimes: {},
        stock: NO_STOCK,
      },
    });
  });

  it('brings one from before there was money along, with empty pockets', () => {
    expect(readSave(VERSION_2_SAVE)).toEqual({
      status: 'ok',
      progress: {
        ...PROGRESS,
        purse: EMPTY_PURSE,
        foundSecretIds: [],
        clock: FIRST_MORNING,
        home: BARE_HOME,
        garden: BARE_GARDEN,
        puppy: null,
        farm: WILD_FARM,
        bestTimes: {},
        stock: NO_STOCK,
      },
    });
  });

  it('brings one from before the hidden missions along, with none of them found', () => {
    const { foundSecretIds, ...before } = PROGRESS;
    expect(foundSecretIds).not.toEqual([]);
    expect(readSave(JSON.stringify({ version: 3, progress: before }))).toEqual({
      status: 'ok',
      progress: {
        ...PROGRESS,
        foundSecretIds: [],
        clock: FIRST_MORNING,
        home: BARE_HOME,
        garden: BARE_GARDEN,
        puppy: null,
        farm: WILD_FARM,
        bestTimes: {},
        stock: NO_STOCK,
      },
    });
  });

  it('brings one from before there were nights along, on a first morning', () => {
    const { clock, home, ...before } = PROGRESS;
    expect(clock).not.toEqual(FIRST_MORNING);
    expect(home).not.toEqual(BARE_HOME);
    expect(readSave(JSON.stringify({ version: 4, progress: before }))).toEqual({
      status: 'ok',
      progress: {
        ...PROGRESS,
        clock: FIRST_MORNING,
        home: BARE_HOME,
        garden: BARE_GARDEN,
        puppy: null,
        farm: WILD_FARM,
        bestTimes: {},
        stock: NO_STOCK,
      },
    });
  });

  it('brings one from before there was anything to buy for the house, or to sow, along', () => {
    const { home, garden, puppy, farm, ...before } = PROGRESS;
    expect(farm).not.toEqual(WILD_FARM);
    expect(home).not.toEqual(BARE_HOME);
    expect(garden).not.toEqual(BARE_GARDEN);
    expect(puppy).not.toBeNull();
    // Exactly as version 5 wrote it.
    const saved = JSON.stringify({ version: 5, updatedAt: 3, progress: before });
    expect(readSave(saved)).toEqual({
      status: 'ok',
      progress: {
        ...PROGRESS,
        home: BARE_HOME,
        garden: BARE_GARDEN,
        puppy: null,
        farm: WILD_FARM,
        bestTimes: {},
        stock: NO_STOCK,
      },
    });
  });

  it("brings one from before there was a field of one's own, and names for puppies, along", () => {
    const { ownName, ...puppy } = PROGRESS.puppy ?? { ownName: '' };
    expect(ownName).not.toBe('');
    const { farm, ...fieldless } = PROGRESS;
    expect(farm).not.toEqual(WILD_FARM);
    const before = { ...fieldless, puppy };
    expect(readSave(JSON.stringify({ version: 6, updatedAt: 3, progress: before }))).toEqual({
      status: 'ok',
      progress: {
        ...PROGRESS,
        bestTimes: {},
        stock: NO_STOCK,
        farm: WILD_FARM,
        puppy: { ...puppy, ownName: '' },
      },
    });
    const without = JSON.stringify({ version: 6, progress: { ...fieldless, puppy: null } });
    expect(readSave(without)).toEqual({
      status: 'ok',
      progress: { ...PROGRESS, bestTimes: {}, stock: NO_STOCK, farm: WILD_FARM, puppy: null },
    });
  });

  it('brings one from before there were races on bicycles along, with no best times', () => {
    const { bestTimes, stock, ...before } = PROGRESS;
    expect([bestTimes, stock]).not.toEqual([{}, NO_STOCK]);
    expect(readSave(JSON.stringify({ version: 7, updatedAt: 3, progress: before }))).toEqual({
      status: 'ok',
      progress: { ...PROGRESS, bestTimes: {}, stock: NO_STOCK },
    });
  });

  it('writes the save of version 1 back as one of this version', () => {
    const { storage, items } = createFakeStorage({ [SAVE_KEY]: VERSION_1_SAVE });
    const store = new SaveStore(storage, () => 9);
    const progress = store.load();
    expect(store.health).toBe('ok');
    store.write(progress);
    expect(JSON.parse(items.get(SAVE_KEY) ?? '')).toEqual({
      version: currentVersion(),
      updatedAt: 9,
      progress: {
        ...PROGRESS,
        storyFlagIds: [],
        purse: EMPTY_PURSE,
        foundSecretIds: [],
        clock: FIRST_MORNING,
        home: BARE_HOME,
        garden: BARE_GARDEN,
        puppy: null,
        farm: WILD_FARM,
        bestTimes: {},
        stock: NO_STOCK,
      },
    });
  });

  it('does not make a damaged save of version 1 any worse', () => {
    const damaged = '{"version":1,"progress":{"discoveredCollectibleIds":["kite"],"bestScores":7}}';
    expect(readSave(damaged)).toEqual({
      status: 'repaired',
      progress: { ...EMPTY_PROGRESS, discoveredCollectibleIds: ['kite'] },
    });
    expect(readSave('{"version":1,"progress":[]}')).toEqual({ status: 'corrupt' });
  });

  // The steps below are made up, to show that any number of them run in order; the code that
  // runs them is the one the real step above goes through.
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
