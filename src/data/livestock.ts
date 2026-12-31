import { CAGE_LOOKS } from '../../shared/village';

/**
 * The hens, ducks and pigs that a player raises behind their house. Prices are in đồng, lengths in
 * meters, times in seconds. An animal grows by a day over every night after a day on which it was
 * fed, as what is sown grows after a day on which it was watered. One that was forgotten is hungry
 * and says so, and nothing worse ever happens to it. Nobody eats any of them: they lay eggs, are
 * company, and may be given to somebody who goes on raising them.
 */

export const STOCK_IDS = ['chicken', 'duck', 'pig'] as const;
export type StockId = (typeof STOCK_IDS)[number];
/** Those that live in the coop and on the pond, and lay. */
export type FowlId = Exclude<StockId, 'pig'>;
export const FOWL_IDS = ['chicken', 'duck'] as const satisfies readonly FowlId[];

export interface Breed {
  /** What a young one costs, and what a grown one is worth to whoever takes it over. */
  readonly price: number;
  readonly worth: number;
  /** After how many days it is half grown, and grown. */
  readonly half: number;
  readonly grown: number;
  /** So many of them there is room for behind a house. */
  readonly room: number;
  /** What the market pays for an egg; 0 for none. */
  readonly egg: number;
}

export const BREEDS: Readonly<Record<StockId, Breed>> = {
  chicken: { price: 10_000, worth: 32_000, half: 1, grown: 3, room: 5, egg: 3_000 },
  duck: { price: 12_000, worth: 36_000, half: 1, grown: 3, room: 5, egg: 4_000 },
  pig: { price: 45_000, worth: 130_000, half: 2, grown: 5, room: 2, egg: 0 },
};

/** Whoever lays was fed the day before: one egg a night. No more than so many wait in the straw. */
export const NEST_ROOM = 6;
/** A hen sits on so many eggs at most, for so many nights; then they are chicks. */
export const BROOD_ROOM = 3;
export const BROOD_NIGHTS = 2;
/** So many eggs go into the basket for the market. */
export const EGG_ROOM = 24;
/** And so many animals into the bamboo cage: young ones, fowls, or one pig as long as it is little. */
export const CAGE_ROOM = { young: 5, fowl: 2, pig: 1 } as const;

/** How far an animal has got. */
export const GROWTHS = ['young', 'half', 'grown'] as const;
export type Growth = (typeof GROWTHS)[number];

/** One animal as it is seen. */
export interface AnimalLook {
  readonly growth: Growth;
  /** One chicken in four grows up to be a cock: he crows, and lays nothing. */
  readonly cock: boolean;
}

/** One kind of them, as it is seen. */
export interface PenLook {
  /** Each keeps its place for as long as it lives here; null for a free one. As many as `room`. */
  readonly animals: readonly (AnimalLook | null)[];
  /** Whether they have been fed today. */
  readonly fed: boolean;
  /** How many eggs lie in the straw. */
  readonly eggs: number;
}

/** Everything behind a house, as it is seen. */
export interface YardLook {
  readonly pens: Readonly<Record<StockId, PenLook>>;
  /** So many eggs the first hen sits on; 0: she does not. */
  readonly brood: number;
  /** Whether the pigs have been washed today. */
  readonly clean: boolean;
}

const emptyPen = (id: StockId): PenLook => ({
  animals: Array.from({ length: BREEDS[id].room }, () => null),
  fed: false,
  eggs: 0,
});
export const EMPTY_YARD: YardLook = {
  pens: { chicken: emptyPen('chicken'), duck: emptyPen('duck'), pig: emptyPen('pig') },
  brood: 0,
  clean: false,
};

/** What a chicken, and any other of them, can look like, by the digit that tells friends of it. */
const CHICKENS: readonly (AnimalLook | null)[] = [
  null,
  { growth: 'young', cock: false },
  { growth: 'half', cock: false },
  { growth: 'grown', cock: false },
  { growth: 'grown', cock: true },
];
const OTHERS = CHICKENS.slice(0, 4);
const looksOf = (id: StockId): readonly (AnimalLook | null)[] =>
  id === 'chicken' ? CHICKENS : OTHERS;
const digitOf = (id: StockId, animal: AnimalLook | null): number => {
  if (!animal) return 0;
  // One cannot tell a cock before he is grown.
  const grown = animal.growth === 'grown';
  return Math.max(
    looksOf(id).findIndex(
      (look) => look?.growth === animal.growth && look.cock === (grown && animal.cock),
    ),
    0,
  );
};

/** All of it as one number, for friends who come to see it; less than `YARD_LOOKS`. */
export function yardCode({ pens, brood, clean }: YardLook): number {
  let code = clean ? 1 : 0;
  code = code * (BROOD_ROOM + 1) + Math.min(brood, BROOD_ROOM);
  for (const id of STOCK_IDS) {
    const { animals, fed, eggs } = pens[id];
    code = code * 2 + (fed ? 1 : 0);
    if (id !== 'pig') code = code * (NEST_ROOM + 1) + Math.min(eggs, NEST_ROOM);
    for (let slot = 0; slot < BREEDS[id].room; slot += 1)
      code = code * looksOf(id).length + digitOf(id, animals[slot] ?? null);
  }
  return code;
}

/** Reads it back. A number that is none leaves the yard empty. */
export function yardFrom(code: number): YardLook {
  if (!Number.isSafeInteger(code) || code <= 0) return EMPTY_YARD;
  let rest = code;
  const next = (base: number): number => {
    const digit = rest % base;
    rest = Math.floor(rest / base);
    return digit;
  };
  const pens: Partial<Record<StockId, PenLook>> = {};
  for (const id of [...STOCK_IDS].reverse()) {
    const looks = looksOf(id);
    const animals: (AnimalLook | null)[] = [];
    for (let slot = 0; slot < BREEDS[id].room; slot += 1)
      animals.unshift(looks[next(looks.length)] ?? null);
    const eggs = id === 'pig' ? 0 : next(NEST_ROOM + 1);
    pens[id] = { animals, eggs, fed: next(2) === 1 };
  }
  const brood = next(BROOD_ROOM + 1);
  return { pens: { ...EMPTY_YARD.pens, ...pens }, brood, clean: next(2) === 1 };
}

/** What is in the bamboo cage: so many of one kind, young or grown. */
export interface Cage {
  readonly id: StockId;
  readonly grown: boolean;
  readonly count: number;
}

const CAGE_MOST = 5;

/** The same as one number, for friends who see it; 0 for no cage. */
export function cageCode(cage: Cage | null): number {
  if (!cage || cage.count <= 0) return 0;
  const kind = STOCK_IDS.indexOf(cage.id) * 2 + (cage.grown ? 1 : 0);
  return 1 + kind * CAGE_MOST + Math.min(cage.count, CAGE_MOST) - 1;
}

export function cageFrom(code: number): Cage | null {
  if (!Number.isInteger(code) || code <= 0 || code >= CAGE_LOOKS) return null;
  const kind = Math.floor((code - 1) / CAGE_MOST);
  const id = STOCK_IDS[Math.floor(kind / 2)];
  return id ? { id, grown: kind % 2 === 1, count: ((code - 1) % CAGE_MOST) + 1 } : null;
}

/** What one can do for the animals of a friend: that friend is told, and finds it done. */
export const CARE_DEEDS = [
  'feed-chicken',
  'feed-duck',
  'feed-pig',
  'wash-pig',
  'scratch-pig',
  'catch-pig',
] as const;
export type CareDeed = (typeof CARE_DEEDS)[number];

/** What a pig is up to that is out of its sty, by its order; friends are told of it. */
export const PIG_DOINGS = [
  'stands',
  'walks',
  /** Out in the yard with its snout in the ground; and off at a gallop. */
  'roots',
  'bolts',
  /** Slips out of somebody's arms; is held; and lies in the mud. */
  'slips',
  'held',
  'wallows',
  /** After whoever leads it, by the rope. */
  'led',
] as const;
export type PigDoing = (typeof PIG_DOINGS)[number];

/** Pigs have a name each, by their place in the sty. Names are the same in both languages. */
export const PIG_NAMES = ['Ụt', 'Ỉn'] as const;

export const STOCK_CONFIG = {
  /** One reaches a trough, a nest, a jar or an animal from here. */
  reach: 1.15,
  /**
   * How long it takes to strew grain, to pour bran, to wash and to scratch a pig: long enough for
   * others to make out what is done. Walking off breaks each of them off.
   */
  strew: 1.9,
  pour: 2.2,
  wash: 3.6,
  scratch: 3.2,
  /**
   * To open the cage and to put a fowl into it, to fill the bucket, to take eggs and to leave them
   * under a hen; to tie a rope round a pig, or untie it; and to put one down in its sty.
   */
  uncage: 1.9,
  cage: 1.7,
  ladle: 2.4,
  gather: 2.2,
  brood: 2,
  tie: 1.5,
  push: 1.6,
  /** They eat for so long. */
  meal: 9,
  told: 4,
  /** From here one buys, and hands over: o Lành has a word for whoever comes by this close. */
  stall: 1.9,
  calls: { near: 7.5, lasts: 4 },
  /** What is put down by itself, by whoever goes this far out of the yard with it in their hands. */
  strays: 1.2,
  /** How fast one goes with a full bucket, behind a flock, and before a pig on a rope; walking, and at a run. */
  pace: {
    bucket: { walk: 2.4, run: 3.4 },
    pole: { walk: 2, run: 3 },
    rope: { walk: 1.9, run: 2.6 },
    pig: { walk: 1.9, run: 2.7 },
  },
  /** The rope is this long. While it is tight nobody gets on until the pig does. */
  rope: { length: 2.5, tight: 0.5 },
  /**
   * A pig that is at least half grown gets out of its sty now and then: not more often than every so
   * many days, and only while its owner is about. It tires within so many seconds of being chased.
   */
  escape: { every: 2, chance: 0.5, tires: 16, grab: 1.25, speed: 4.6, tired: 2.1 },
  /** So long after sunrise, and so long before dusk, a pig has that in mind: seconds since sunrise. */
  restless: { from: 40, until: 560, least: 9, spread: 16 },
  /**
   * Running after it. From `near` one throws oneself at it and flies for `flight` seconds, no
   * farther than `far`; then one lies in the mud for `sprawl` seconds, or has it in one's arms, until
   * it has wriggled free: `grip` seconds, and at a run they go by faster.
   */
  chase: { near: 2.3, far: 1.9, high: 0.34, flight: 0.42, sprawl: 1.7, grip: 9, hasty: 1.7 },
  /** It smells the bran from here, and loses the smell there; and so near the gap it goes in. */
  lure: { from: 4.5, to: 7, gap: 0.95 },
  /** Left alone for so long it has had enough, and sooner if nobody is there at all. */
  bored: { near: 6, alone: 45, left: 14 },
  /** A friend who has thrown themselves at it hears within so many seconds whether they have it. */
  verdict: 1.3,
} as const;
