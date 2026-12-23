/** What a save remembers. Ids and numbers only: nothing about the person who plays. */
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
  };
  return { status: intact ? 'ok' : 'repaired', progress: read };
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
