/**
 * What dogs, cats, cattle, cocks, pigs, chicks, people and storms sound like is recorded, not synthesised (the band at the feast
 * is, but ahead of time): nothing drawn in tones passes for a dog, let alone for a monk at his
 * prayers or a child whose shorts are being torn (`ow`: "Đau!"). Each is a file
 * `public/assets/audio/<name>.wav`, cut from a CC0 recording that `ASSET_CREDITS.md` names, with
 * its peak at 0.9 of full scale at most, and packed (see `adpcm.ts`). The number is how loud it is
 * played, before the volume of its bus: a bark is the loudest thing in the game.
 */
export const RECORDINGS = {
  'bark-big-1': 0.6,
  'bark-big-2': 0.6,
  'bark-big-3': 0.6,
  'bark-big-4': 0.55,
  'bark-big-5': 0.6,
  'bark-big-6': 0.6,
  'bark-small-1': 0.55,
  'bark-small-2': 0.55,
  'bark-small-3': 0.55,
  'bark-small-4': 0.55,
  'bark-small-5': 0.55,
  growl: 0.42,
  yip: 0.28,
  pant: 0.16,
  'meow-1': 0.3,
  'meow-2': 0.26,
  'meow-3': 0.3,
  'low-1': 0.4,
  'low-2': 0.4,
  'crow-1': 0.44,
  'crow-2': 0.42,
  'crow-3': 0.38,
  'grunt-1': 0.4,
  'grunt-2': 0.4,
  'grunt-3': 0.42,
  'grunt-4': 0.36,
  'squeal-1': 0.3,
  'squeal-2': 0.3,
  guzzle: 0.36,
  'peep-1': 0.11,
  'peep-2': 0.11,
  'peep-3': 0.11,
  'cheep-1': 0.12,
  'cheep-2': 0.12,
  'ow-1': 0.42,
  'ow-2': 0.4,
  'ow-3': 0.38,
  'ow-4': 0.38,
  chant: 0.5,
  feast: 0.8,
  recess: 0.42,
  recital: 0.4,
  hooray: 0.5,
  rain: 0.4,
  'thunder-near': 0.55,
  'thunder-mid': 0.5,
  'thunder-far': 0.5,
} as const satisfies Record<string, number>;

export type RecordedCue = keyof typeof RECORDINGS;

/** The monk's chanting: half a minute that goes round and round. */
export const CHANT = 'chant' satisfies RecordedCue;

/** The band at the feast: half a minute of music, made by `scripts/generate-feast-music.mjs`. */
export const FEAST_TUNE = 'feast' satisfies RecordedCue;

/** The village school: its yard at play, a class that reads aloud, both of which go round, and hooray. */
export const SCHOOL_VOICES = {
  yard: 'recess',
  reading: 'recital',
  cheer: 'hooray',
} as const satisfies Record<string, RecordedCue>;

/** Rain on leaves and tiles, which goes round; and thunder: overhead, close by, and far away. */
export const RAIN = 'rain' satisfies RecordedCue;
export const THUNDER = {
  near: 'thunder-near',
  mid: 'thunder-mid',
  far: 'thunder-far',
} as const satisfies Record<string, RecordedCue>;

/** The barks of a big and of a small dog: takes of one dog each, so that a dog stays itself. */
export const BARKS = {
  big: ['bark-big-1', 'bark-big-2', 'bark-big-3', 'bark-big-4', 'bark-big-5', 'bark-big-6'],
  small: ['bark-small-1', 'bark-small-2', 'bark-small-3', 'bark-small-4', 'bark-small-5'],
} as const satisfies Record<string, readonly RecordedCue[]>;

export type BarkKind = keyof typeof BARKS;

/** And what cats, cattle and cocks have to say. */
export const CALLS = {
  meow: ['meow-1', 'meow-2', 'meow-3'],
  low: ['low-1', 'low-2'],
  crow: ['crow-1', 'crow-2', 'crow-3'],
} as const satisfies Record<string, readonly RecordedCue[]>;

/** And pigs, chicks and ducklings, behind the houses. */
export const BARN_CALLS = {
  grunt: ['grunt-1', 'grunt-2', 'grunt-3', 'grunt-4'],
  squeal: ['squeal-1', 'squeal-2'],
  guzzle: ['guzzle'],
  peep: ['peep-1', 'peep-2', 'peep-3'],
  cheep: ['cheep-1', 'cheep-2'],
} as const satisfies Record<string, readonly RecordedCue[]>;

export const isBarnCall = (call: string): call is keyof typeof BARN_CALLS =>
  Object.hasOwn(BARN_CALLS, call);

export function isRecorded(cue: string): cue is RecordedCue {
  return Object.hasOwn(RECORDINGS, cue);
}

const ALL = Object.keys(RECORDINGS).filter(isRecorded);

const ANIMALS: readonly RecordedCue[] = Object.values(CALLS).flat();
const BARN: readonly RecordedCue[] = Object.values(BARN_CALLS).flat();
const PUPILS: readonly RecordedCue[] = Object.values(SCHOOL_VOICES);
const STORM: readonly RecordedCue[] = [RAIN, ...Object.values(THUNDER)];
const LATER: readonly RecordedCue[] = [...ANIMALS, ...BARN, ...PUPILS, ...STORM, CHANT, FEAST_TUNE];

/**
 * What is fetched together: the dogs do not wait for the cats and cattle, nor for the monk, the
 * band, the school or a storm, each of which is far larger than all of them, and far from where the
 * game begins, or from when.
 */
export const BATCHES: readonly (readonly RecordedCue[])[] = [
  ALL.filter((cue) => !LATER.includes(cue)),
  ANIMALS,
  PUPILS,
  STORM,
  [CHANT],
  [FEAST_TUNE],
  // Nobody has a pig before they have been to the market.
  BARN,
];

/** A file fails at most this often before the game goes on without it. */
const ATTEMPTS = 2;

/**
 * Fetches recordings, all of them unless told which. A file that cannot be had is left out: the
 * game is played without that sound rather than not at all. `read` gets a file's bytes, and throws
 * if it cannot.
 */
export async function loadRecordings(
  baseUrl: string,
  read: (url: string) => Promise<ArrayBuffer>,
  cues: readonly RecordedCue[] = ALL,
): Promise<ReadonlyMap<RecordedCue, ArrayBuffer>> {
  const files = new Map<RecordedCue, ArrayBuffer>();
  await Promise.all(
    cues.map(async (cue) => {
      for (let attempt = 0; attempt < ATTEMPTS && !files.has(cue); attempt += 1) {
        try {
          files.set(cue, await read(`${baseUrl}audio/${cue}.wav`));
        } catch {
          // Tried again, then done without.
        }
      }
    }),
  );
  return files;
}
