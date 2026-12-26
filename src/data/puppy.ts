import type { DogLook } from './dogLooks';

/**
 * A puppy of one's own: which one of the litter it is, what it is called, how it grows and what
 * it can be taught. Lengths in meters, times in seconds. It has grown by a day over every night
 * after a day on which it was fed; one that was forgotten is hungry, and nothing worse.
 */

/** The litter in the yard, in the order in which it is looked at. */
export const PUPPY_COATS = ['golden', 'inky', 'patched', 'brown'] as const;
export type PuppyCoat = (typeof PUPPY_COATS)[number];

/** What it can be called: something good to eat, as children call them. Names are not translated. */
export const PUPPY_NAMES = [
  { id: 'khoai', name: 'Khoai' },
  { id: 'bap', name: 'Bắp' },
  { id: 'dau', name: 'Đậu' },
  { id: 'nep', name: 'Nếp' },
  { id: 'com', name: 'Cốm' },
  { id: 'buoi', name: 'Bưởi' },
  { id: 'keo', name: 'Kẹo' },
  { id: 'gao', name: 'Gạo' },
] as const;
export type PuppyNameId = (typeof PUPPY_NAMES)[number]['id'];

export function puppyName(id: PuppyNameId): string {
  return PUPPY_NAMES.find((each) => each.id === id)?.name ?? '';
}

/**
 * How it grows: after so many days on which it was fed it is as large as this against a village
 * dog, with a head that is still too big for it, and a snout and legs that catch up.
 */
export const PUPPY_STAGES = [
  { days: 0, scale: 0.44, headScale: 1.44, snout: 0.62, girth: 1.18 },
  { days: 2, scale: 0.51, headScale: 1.36, snout: 0.7, girth: 1.13 },
  { days: 4, scale: 0.59, headScale: 1.28, snout: 0.8, girth: 1.08 },
  { days: 7, scale: 0.68, headScale: 1.18, snout: 0.9, girth: 1.04 },
] as const;

/** What it does for whoever it belongs to; from which stage on, and how often one practises it. */
export const PUPPY_TRICKS = [
  { id: 'sit', stage: 0, tries: 2 },
  { id: 'paw', stage: 0, tries: 3 },
  { id: 'lie', stage: 1, tries: 3 },
  { id: 'speak', stage: 1, tries: 3 },
  { id: 'spin', stage: 2, tries: 3 },
  { id: 'bow', stage: 2, tries: 4 },
] as const;
export type PuppyTrick = (typeof PUPPY_TRICKS)[number];
export type PuppyTrickId = PuppyTrick['id'];

export function trickOf(id: PuppyTrickId): PuppyTrick {
  return PUPPY_TRICKS.find((trick) => trick.id === id) ?? PUPPY_TRICKS[0];
}

/** What a puppy is doing, as it is seen, also by friends: they are told its place in this list. */
export const PUPPY_DOINGS = [
  /** Sitting and looking about; sitting and looking at whoever it belongs to. */
  'rests',
  'sits',
  'follows',
  'lies',
  'sleeps',
  'eats',
  /** Head to one side: it has not understood a word. */
  'puzzled',
  'paw',
  'speaks',
  'spins',
  'bows',
  'happy',
  /** In the basket of a bicycle, or beside somebody in a boat. */
  'rides',
] as const;
export type PuppyDoing = (typeof PUPPY_DOINGS)[number];

/** What each trick looks like. */
export const TRICK_DOINGS: Readonly<Record<PuppyTrickId, PuppyDoing>> = {
  sit: 'sits',
  paw: 'paw',
  lie: 'lies',
  speak: 'speaks',
  spin: 'spins',
  bow: 'bows',
};

/** A puppy as it is seen: which one, how big, and its name for whoever comes closer. */
export interface PuppyLook {
  readonly coat: PuppyCoat;
  readonly stage: number;
  readonly name: PuppyNameId;
}

/** The same as one number, for friends; 0 for no puppy. */
export function puppyCode(look: PuppyLook | null): number {
  if (!look) return 0;
  const name = PUPPY_NAMES.findIndex(({ id }) => id === look.name);
  const coat = PUPPY_COATS.indexOf(look.coat);
  return 1 + coat + PUPPY_COATS.length * (look.stage + PUPPY_STAGES.length * name);
}

/** Reads it back. A number that is none is no puppy. */
export function puppyFrom(code: number): PuppyLook | null {
  if (!Number.isSafeInteger(code) || code <= 0) return null;
  const rest = Math.floor((code - 1) / PUPPY_COATS.length);
  const coat = PUPPY_COATS[(code - 1) % PUPPY_COATS.length];
  const name = PUPPY_NAMES[Math.floor(rest / PUPPY_STAGES.length)];
  if (!coat || !name) return null;
  return { coat, stage: rest % PUPPY_STAGES.length, name: name.id };
}

const DARK_EYES = { nose: '#2A1B16', eye: '#2A1B16', iris: '#7A4A22', tongue: '#E8857A' } as const;

type Coat = Pick<DogLook, 'tail' | 'fluff' | 'browDots' | 'patches' | 'colors'> & {
  /** Ears that will stand up once it has grown. */
  readonly pricks: boolean;
};

/** Each with a collar of its own colour, so that friends tell theirs apart. */
const COATS: Readonly<Record<PuppyCoat, Coat>> = {
  golden: {
    tail: 'curled',
    fluff: 0.94,
    browDots: false,
    pricks: true,
    colors: {
      ...DARK_EYES,
      coat: '#DB9A3C',
      belly: '#F8EACB',
      muzzle: '#F8EACB',
      paws: '#F8EACB',
      brow: '#DB9A3C',
      collar: '#C8402F',
      tag: '#E0B050',
      contour: '#5A3A1C',
    },
  },
  inky: {
    tail: 'stub',
    fluff: 1,
    browDots: true,
    pricks: false,
    colors: {
      ...DARK_EYES,
      coat: '#3A3540',
      belly: '#F4EFE6',
      muzzle: '#C98A3C',
      paws: '#F4EFE6',
      brow: '#C98A3C',
      collar: '#E0B050',
      tag: '#F4EFE6',
      contour: '#17131A',
    },
  },
  patched: {
    tail: 'stub',
    fluff: 1,
    browDots: false,
    pricks: false,
    patches: '#A85F2E',
    colors: {
      ...DARK_EYES,
      coat: '#F2EADB',
      belly: '#FFFFFF',
      muzzle: '#FFFFFF',
      paws: '#FFFFFF',
      brow: '#F2EADB',
      collar: '#3F7FB5',
      tag: '#E0B050',
      contour: '#5A4A3F',
    },
  },
  brown: {
    tail: 'curled',
    fluff: 1.06,
    browDots: false,
    pricks: true,
    colors: {
      ...DARK_EYES,
      coat: '#7A5236',
      belly: '#E3C79B',
      muzzle: '#E3C79B',
      paws: '#E3C79B',
      brow: '#7A5236',
      collar: '#4D9A91',
      tag: '#F4EFE6',
      contour: '#33211A',
    },
  },
};

/** From this stage on the ears of those that have such ears stand up. */
const PRICKED_FROM = 2;

/** What a puppy of this coat looks like at a stage; the shapes are those of every dog. */
export function puppyDogLook({ coat, stage }: Pick<PuppyLook, 'coat' | 'stage'>): DogLook {
  const { pricks, ...rest } = COATS[coat];
  const { scale, headScale, snout, girth } = PUPPY_STAGES[stage] ?? PUPPY_STAGES[0];
  const ears = pricks && stage >= PRICKED_FROM ? 'pricked' : 'floppy';
  return { ...rest, scale, headScale, snout, girth, ears };
}

/** Its body: a small upright cylinder that turns on the spot and is quick off the mark. */
export const PUPPY_BODY = {
  radius: 0.16,
  height: 0.42,
  acceleration: 16,
  turnRate: 9,
  /** Steps up to this height are none: it comes along into the house. */
  climb: 0.3,
} as const;

export const PUPPY_WALK = {
  /** It sets off once whoever it follows is this far away, and stops this close behind them. */
  start: 1.9,
  stop: 1.15,
  /** It walks no slower than this, catches up by so much for every meter, and runs up to that. */
  slowest: 1.3,
  eager: 1.5,
  /** And falls back by so much when it is closer than that to somebody who walks on. */
  shy: 4,
  fastest: 7.4,
  /** With whoever is faster than that, behind a friend on a bicycle, it keeps up all the same. */
  lead: 1.12,
  /** A crumb of the way they went lies every so many meters, and there are so many of them. */
  crumb: 0.45,
  crumbs: 96,
  /** Farther than this in one step they did not walk: it is put down beside them. */
  leap: 3,
  /** A gap in the way that is wider than this, as after a swim, has to be got over otherwise. */
  gap: 1.6,
  /** Unless it can see across: it runs so far straight on, over dry and open land. */
  across: 12,
  /**
   * Getting nowhere for so long, it hops over whatever is in the way: so high and for so long, or
   * as high as it takes, up to what somebody can jump over.
   */
  stuck: 0.7,
  hop: { height: 0.42, time: 0.42, spare: 0.12, most: 1.3 },
  /** Left behind, it turns up again when nobody looks, or after this long at the latest. */
  patience: 9,
  /** After standing about for so long it looks around, lies down, and falls asleep. */
  bored: 9,
  tired: 26,
  asleep: 55,
} as const;

export const PUPPY_CONFIG = {
  /** The litter is looked at, and the bowl filled, from this close. */
  reach: 1.35,
  leave: 1.75,
  /** One plays with a puppy that is this close, and stands still for it. */
  near: 1.7,
  still: 0.5,
  /** It comes and sits so far before whoever plays with it, who stays on the spot. */
  front: 0.78,
  stray: 1.5,
  /** At home it can be told to stay, or to come along: so near to where it sleeps. */
  home: 9,
  /** For so long it eats, does a trick, looks puzzled, and is happy. */
  meal: 3.6,
  trick: 1.7,
  puzzled: 1.5,
  happy: 1.9,
  /** What came of it is told for so long. */
  told: 3.4,
} as const;
