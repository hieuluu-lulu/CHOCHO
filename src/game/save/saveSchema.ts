import { DAY_LENGTH } from '../../data/day';

/** Work that has been begun and not been paid for yet: whoever comes back goes on with it. */
export interface SavedJobs {
  /** Whether the plot is planted, and the farmer still owes the wages for it. */
  readonly planted: boolean;
  /** Handfuls of tea in the basket on their back; null without a basket. */
  readonly tea: number | null;
  /** Who waits for the parcel on their back; empty for nobody. */
  readonly parcelFor: string;
  readonly dented: boolean;
}

export const NO_JOBS: SavedJobs = { planted: false, tea: null, parcelFor: '', dented: false };

/** Whom they have wished a good year to, by the number that makes them who they are; on which day. */
export interface SavedWishes {
  readonly day: number;
  readonly to: readonly number[];
}

/** What the player has on them that is worth something. */
export interface SavedPurse {
  readonly money: number;
  /** How many there are of each fish in the creel. */
  readonly fish: Readonly<Record<string, number>>;
  /** The gift that has been paid for and not been given yet; empty for none. */
  readonly giftId: string;
  readonly jobs: SavedJobs;
  /** Which old people they have wished a good year to today; none out of season. */
  readonly wished?: SavedWishes;
}

export const EMPTY_PURSE: SavedPurse = { money: 0, fish: {}, giftId: '', jobs: NO_JOBS };

/** What time it is in the village: the day, from 1, and whole seconds of play since sunrise. */
export interface SavedClock {
  readonly day: number;
  readonly time: number;
}

export const FIRST_MORNING: SavedClock = { day: 1, time: 0 };

/** How the player has furnished their home. */
export interface SavedHome {
  /** Everything they have bought for it. */
  readonly ownedIds: readonly string[];
  /** What of it stands where: the id of a thing by that of its spot. A bare spot is left out. */
  readonly placed: Readonly<Record<string, string>>;
}

export const BARE_HOME: SavedHome = { ownedIds: [], placed: {} };

/** A vegetable bed that has been sown. */
export interface SavedBed {
  readonly cropId: string;
  /** For how many days it has grown. */
  readonly grown: number;
  /** The day on which it was watered last; 0 for never. */
  readonly wateredOn: number;
}

/** The beds in the yard, and what has been picked from them. */
export interface SavedGarden {
  /** One for every bed, in their order; null for a bare one, and none for bare ones at the end. */
  readonly beds: readonly (SavedBed | null)[];
  /** How many there are of each crop in the basket for the market. */
  readonly produce: Readonly<Record<string, number>>;
}

export const BARE_GARDEN: SavedGarden = { beds: [], produce: {} };

/** A patch of the player's own fields whose ground has been broken. */
export interface SavedPatch {
  /** For how many days it has grown; null as long as nothing is planted there. */
  readonly grown: number | null;
  /** The day on which it was looked after last; 0 for never. */
  readonly tendedOn: number;
}

/** The player's own vegetables, rice and tea, and what they have brought in from there. */
export interface SavedFarm {
  /** By the id of a plot, its patches in their order: null for a wild one. */
  readonly plots: Readonly<Record<string, readonly (SavedPatch | null)[]>>;
  readonly produce: Readonly<Record<string, number>>;
}

export const WILD_FARM: SavedFarm = { plots: {}, produce: {} };

/** A hen, a duck or a pig: how many days it has grown, and whether it is a cock. */
export interface SavedAnimal {
  readonly grown: number;
  readonly cock: boolean;
}

/** All of one kind behind the house. */
export interface SavedPen {
  /** By their places; null for a free one. */
  readonly animals: readonly (SavedAnimal | null)[];
  /** The day on which they were fed last; 0 for never. */
  readonly fedOn: number;
  readonly eggs: number;
}

/** What the player raises behind their house. */
export interface SavedStock {
  readonly pens: Readonly<Partial<Record<string, SavedPen>>>;
  /** Eggs for the market. */
  readonly basket: Readonly<Record<string, number>>;
  /** Who sits in the bamboo cage; null without one. */
  readonly cage: {
    readonly id: string;
    readonly grown: boolean;
    readonly animals: readonly SavedAnimal[];
  } | null;
  /** Eggs under a hen, and since which day. */
  readonly brood: number;
  readonly broodSince: number;
  readonly washedOn: number;
  /** The day on which a pig got out of its sty last; 0 for never. */
  readonly escapedOn: number;
  /** How many chickens there have been, and up to which day all of this has been worked out. */
  readonly hatched: number;
  readonly day: number;
}

export const NO_STOCK: SavedStock = {
  ...{ pens: {}, basket: {}, cage: null, brood: 0, broodSince: 0 },
  ...{ washedOn: 0, escapedOn: 0, hatched: 0, day: 0 },
};

/** A puppy that has been taken in. */
export interface SavedPuppy {
  readonly coatId: string;
  readonly nameId: string;
  /** What the player calls it in their own words; empty for the name with that id. Since version 7. */
  readonly ownName: string;
  /** On how many days it was fed, and on which one last; 0 for never. */
  readonly meals: number;
  readonly fedOn: number;
  /** Whether it comes along, or waits at home. */
  readonly along: boolean;
  /** How often each trick has been practised. */
  readonly practice: Readonly<Record<string, number>>;
}

/**
 * What a save remembers. Ids and numbers only, but for the name of a puppy: nothing about the
 * person who plays.
 */
export interface SavedProgress {
  readonly discoveredCollectibleIds: readonly string[];
  readonly discoveredPlaceIds: readonly string[];
  readonly learnedLessonIds: readonly string[];
  readonly completedMissionIds: readonly string[];
  readonly bestScores: Readonly<Record<string, number>>;
  readonly unlockedCosmeticIds: readonly string[];
  readonly wornCosmeticId: string;
  /** What has happened in the story. Since version 2. */
  readonly storyFlagIds: readonly string[];
  /** Money, the fish in the creel, a gift that has been bought and jobs. Since version 3. */
  readonly purse: SavedPurse;
  /** The hidden missions that were found out. Since version 4. */
  readonly foundSecretIds: readonly string[];
  /** Which day it is, and what time. Since version 5. */
  readonly clock: SavedClock;
  /** What they have bought for their home, and where it stands. Since version 6. */
  readonly home: SavedHome;
  /** What grows in the beds of their yard, and what they have picked. Since version 6. */
  readonly garden: SavedGarden;
  /** What grows in their corner of the fields. Since version 7. */
  readonly farm: SavedFarm;
  /** Their best time on each course of đua xe đạp, in hundredths of a second. Since version 8. */
  readonly bestTimes: Readonly<Record<string, number>>;
  /** The animals behind their house. Since version 9. */
  readonly stock: SavedStock;
  /** Their puppy; null without one. Since version 6. */
  readonly puppy: SavedPuppy | null;
}

export interface SaveData {
  readonly version: number;
  /** When it was written, in milliseconds since 1970. */
  readonly updatedAt: number;
  readonly progress: SavedProgress;
}

export type JsonObject = Readonly<Record<string, unknown>>;
/** Turns a save of one version into one of the next. It may rely on nothing being valid. */
export type SaveMigration = (save: JsonObject) => JsonObject;

/**
 * One step per version there has been: the first turns version 1 into 2, and so on. To change the
 * format, append a step here; the current version follows from the length of the list.
 */
export const SAVE_MIGRATIONS: readonly SaveMigration[] = [
  // 1 → 2: the story. A save from before it has seen none of it.
  (save) => ({
    ...save,
    version: 2,
    progress: isObject(save.progress) ? { ...save.progress, storyFlagIds: [] } : save.progress,
  }),
  // 2 → 3: money. Whoever played before there was any starts without.
  (save) => ({
    ...save,
    version: 3,
    progress: isObject(save.progress) ? { ...save.progress, purse: EMPTY_PURSE } : save.progress,
  }),
  // 3 → 4: the hidden missions. What was done before there were any was not looked at.
  (save) => ({
    ...save,
    version: 4,
    progress: isObject(save.progress) ? { ...save.progress, foundSecretIds: [] } : save.progress,
  }),
  // 4 → 5: days and nights. Whoever played before there were any wakes up on a first morning.
  (save) => ({
    ...save,
    version: 5,
    progress: isObject(save.progress) ? { ...save.progress, clock: FIRST_MORNING } : save.progress,
  }),
  // 5 → 6: a home of one's own. Before there was anything to buy for it, or to sow, the room
  // and the beds in the yard were bare, and no puppy ran about there.
  (save) => ({
    ...save,
    version: 6,
    progress: isObject(save.progress)
      ? { ...save.progress, home: BARE_HOME, garden: BARE_GARDEN, puppy: null }
      : save.progress,
  }),
  // 6 → 7: fields of one's own, all of them wild; and a puppy can be called anything. Until then
  // it had one of the names on the list.
  (save) => {
    const { progress } = save;
    if (!isObject(progress)) return { ...save, version: 7 };
    const { puppy } = progress;
    const named = isObject(puppy) ? { puppy: { ...puppy, ownName: '' } } : {};
    return { ...save, version: 7, progress: { ...progress, farm: WILD_FARM, ...named } };
  },
  // 7 → 8: bicycle races. Nobody has ridden one yet.
  (save) => ({
    ...save,
    version: 8,
    progress: isObject(save.progress) ? { ...save.progress, bestTimes: {} } : save.progress,
  }),
  // 8 → 9: hens, ducks and pigs. There was no yard behind the house to keep them in.
  (save) => ({
    ...save,
    version: 9,
    progress: isObject(save.progress) ? { ...save.progress, stock: NO_STOCK } : save.progress,
  }),
];

export const EMPTY_PROGRESS: SavedProgress = {
  discoveredCollectibleIds: [],
  discoveredPlaceIds: [],
  learnedLessonIds: [],
  completedMissionIds: [],
  bestScores: {},
  unlockedCosmeticIds: [],
  wornCosmeticId: '',
  storyFlagIds: [],
  purse: EMPTY_PURSE,
  foundSecretIds: [],
  clock: FIRST_MORNING,
  home: BARE_HOME,
  garden: BARE_GARDEN,
  farm: WILD_FARM,
  bestTimes: {},
  stock: NO_STOCK,
  puppy: null,
};

export type SaveReading =
  /** `repaired`: some of it was not valid and has been left out. */
  | { readonly status: 'ok' | 'repaired'; readonly progress: SavedProgress }
  | { readonly status: 'corrupt' }
  /** Written by a later version of the game, which knows better what is in it. */
  | { readonly status: 'newer' };

export function currentVersion(migrations: readonly SaveMigration[] = SAVE_MIGRATIONS): number {
  return migrations.length + 1;
}

export function serializeSave(progress: SavedProgress, updatedAt: number): string {
  const save: SaveData = { version: currentVersion(), updatedAt, progress };
  return JSON.stringify(save);
}

/** Reads a stored save of any version. Never throws, whatever the text is. */
export function readSave(
  text: string,
  migrations: readonly SaveMigration[] = SAVE_MIGRATIONS,
): SaveReading {
  let save: unknown;
  try {
    save = JSON.parse(text);
  } catch {
    return { status: 'corrupt' };
  }
  if (!isObject(save)) return { status: 'corrupt' };
  const { version } = save;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1)
    return { status: 'corrupt' };
  if (version > currentVersion(migrations)) return { status: 'newer' };

  try {
    let upgraded: JsonObject = save;
    for (const migrate of migrations.slice(version - 1)) upgraded = migrate(upgraded);
    return isObject(upgraded.progress) ? validate(upgraded.progress) : { status: 'corrupt' };
  } catch {
    return { status: 'corrupt' };
  }
}

/** Keeps every value that is what it should be and leaves out the rest. */
function validate(progress: JsonObject): SaveReading {
  let intact = true;
  const ids = (value: unknown): string[] => {
    if (!Array.isArray(value)) {
      intact = false;
      return [];
    }
    const valid = value.filter((id): id is string => typeof id === 'string');
    if (valid.length !== value.length) intact = false;
    return [...new Set(valid)];
  };
  const scores = (value: unknown): Record<string, number> => {
    if (!isObject(value)) {
      intact = false;
      return {};
    }
    const entries = Object.entries(value);
    const valid = entries.filter((entry): entry is [string, number] => isScore(entry[1]));
    if (valid.length !== entries.length) intact = false;
    return Object.fromEntries(valid);
  };
  const jobs = (value: unknown): SavedJobs => {
    if (!isObject(value)) return NO_JOBS;
    const { planted, tea, parcelFor, dented } = value;
    return {
      planted: planted === true,
      tea: isScore(tea) ? tea : null,
      parcelFor: typeof parcelFor === 'string' ? parcelFor : '',
      dented: dented === true,
    };
  };
  const wishes = (value: unknown): Pick<SavedPurse, 'wished'> => {
    if (!isObject(value) || !isScore(value.day) || !Array.isArray(value.to)) return {};
    return { wished: { day: value.day, to: value.to.filter(isScore) } };
  };
  const purse = (value: unknown): SavedPurse => {
    if (!isObject(value)) {
      intact = false;
      return EMPTY_PURSE;
    }
    const { money, giftId } = value;
    if (!isScore(money) || typeof giftId !== 'string') intact = false;
    return {
      money: isScore(money) ? money : 0,
      fish: scores(value.fish),
      giftId: typeof giftId === 'string' ? giftId : '',
      jobs: jobs(value.jobs),
      ...wishes(value.wished),
    };
  };
  const clock = (value: unknown): SavedClock => {
    const { day, time } = isObject(value) ? value : {};
    if (isScore(day) && day > 0 && isScore(time) && time < DAY_LENGTH) return { day, time };
    intact = false;
    return FIRST_MORNING;
  };
  const home = (value: unknown): SavedHome => {
    if (!isObject(value) || !isObject(value.placed)) {
      intact = false;
      return BARE_HOME;
    }
    const entries = Object.entries(value.placed);
    const placed = entries.filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    );
    if (placed.length !== entries.length) intact = false;
    return { ownedIds: ids(value.ownedIds), placed: Object.fromEntries(placed) };
  };
  const garden = (value: unknown): SavedGarden => {
    if (!isObject(value) || !Array.isArray(value.beds)) {
      intact = false;
      return BARE_GARDEN;
    }
    const beds = value.beds.map((bed: unknown): SavedBed | null => {
      if (bed === null) return null;
      const { cropId, grown, wateredOn } = isObject(bed) ? bed : {};
      if (typeof cropId === 'string' && isScore(grown) && isScore(wateredOn))
        return { cropId, grown, wateredOn };
      intact = false;
      return null;
    });
    return { beds, produce: scores(value.produce) };
  };
  const patch = (value: unknown): SavedPatch | null => {
    if (value === null) return null;
    const { grown, tendedOn } = isObject(value) ? value : {};
    if ((grown === null || isScore(grown)) && isScore(tendedOn)) return { grown, tendedOn };
    intact = false;
    return null;
  };
  const farm = (value: unknown): SavedFarm => {
    if (!isObject(value) || !isObject(value.plots)) {
      intact = false;
      return WILD_FARM;
    }
    const plots = Object.entries(value.plots).map(
      ([id, patches]): readonly [string, readonly (SavedPatch | null)[]] => {
        if (Array.isArray(patches)) return [id, patches.map(patch)];
        intact = false;
        return [id, []];
      },
    );
    return { plots: Object.fromEntries(plots), produce: scores(value.produce) };
  };
  const animal = (value: unknown): SavedAnimal | null => {
    if (value === null) return null;
    const { grown, cock } = isObject(value) ? value : {};
    if (isScore(grown) && typeof cock === 'boolean') return { grown, cock };
    intact = false;
    return null;
  };
  const whole = (value: unknown): number => {
    if (isScore(value)) return value;
    intact = false;
    return 0;
  };
  const stock = (value: unknown): SavedStock => {
    if (!isObject(value) || !isObject(value.pens)) {
      intact = false;
      return NO_STOCK;
    }
    const pens = Object.entries(value.pens).map(([id, pen]): readonly [string, SavedPen] => {
      const { animals, fedOn, eggs } = isObject(pen) ? pen : {};
      if (!Array.isArray(animals)) intact = false;
      const kept = Array.isArray(animals) ? animals.map(animal) : [];
      return [id, { animals: kept, fedOn: whole(fedOn), eggs: whole(eggs) }];
    });
    const { cage } = value;
    let caged: SavedStock['cage'] = null;
    if (isObject(cage) && typeof cage.id === 'string' && Array.isArray(cage.animals)) {
      const animals = cage.animals.map(animal).filter((each) => each !== null);
      caged = { id: cage.id, grown: cage.grown === true, animals };
    } else if (cage !== null) intact = false;
    return {
      ...{ pens: Object.fromEntries(pens), basket: scores(value.basket), cage: caged },
      ...{ brood: whole(value.brood), broodSince: whole(value.broodSince) },
      ...{ washedOn: whole(value.washedOn), escapedOn: whole(value.escapedOn) },
      ...{ hatched: whole(value.hatched), day: whole(value.day) },
    };
  };
  const puppy = (value: unknown): SavedPuppy | null => {
    if (value === null) return null;
    const { coatId, nameId, ownName, meals, fedOn, along, practice } = isObject(value) ? value : {};
    if (typeof coatId === 'string' && typeof nameId === 'string' && isScore(meals)) {
      if (!isScore(fedOn) || typeof along !== 'boolean') intact = false;
      if (typeof ownName !== 'string') intact = false;
      return {
        coatId,
        nameId,
        ownName: typeof ownName === 'string' ? ownName : '',
        meals,
        fedOn: isScore(fedOn) ? fedOn : 0,
        along: along !== false,
        practice: scores(practice),
      };
    }
    intact = false;
    return null;
  };
  const { wornCosmeticId: worn } = progress;
  if (typeof worn !== 'string') intact = false;

  const read: SavedProgress = {
    discoveredCollectibleIds: ids(progress.discoveredCollectibleIds),
    discoveredPlaceIds: ids(progress.discoveredPlaceIds),
    learnedLessonIds: ids(progress.learnedLessonIds),
    completedMissionIds: ids(progress.completedMissionIds),
    bestScores: scores(progress.bestScores),
    unlockedCosmeticIds: ids(progress.unlockedCosmeticIds),
    wornCosmeticId: typeof worn === 'string' ? worn : '',
    storyFlagIds: ids(progress.storyFlagIds),
    purse: purse(progress.purse),
    foundSecretIds: ids(progress.foundSecretIds),
    clock: clock(progress.clock),
    home: home(progress.home),
    garden: garden(progress.garden),
    farm: farm(progress.farm),
    bestTimes: scores(progress.bestTimes),
    stock: stock(progress.stock),
    puppy: puppy(progress.puppy),
  };
  return { status: intact ? 'ok' : 'repaired', progress: read };
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
