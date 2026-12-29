import { createRandom } from '../utils/createRandom';
import type { FolkTask } from './folk';

/** From when to when they set off, in seconds since sunrise: see `day.ts`. */
type Hours = readonly [from: number, to: number];

/**
 * When people go home in the evening, each of them at a time of their own between these two: first
 * whoever works or plays out in the open, then the market and the street, and at last whoever still
 * has guests.
 */
export const GOING_HOME: Readonly<Record<'outdoors' | 'street' | 'late', Hours>> = {
  outdoors: [556, 668],
  street: [606, 738],
  late: [684, 716],
};

/**
 * They set off sooner than that if they have far to go: by then whoever has a house in the village
 * is through its door, before it is night, and whoever lives beyond the last house has left the
 * country behind, while it is still light.
 */
export const INDOORS = { door: 744, beyond: 694 } as const;

/** Where everybody lives is worked out from here on, before the first of them sets off. */
export const PLANNING = 430;

/**
 * Between these the landings are closed: whoever is still out on the river puts in, and nobody
 * is taken over any more. The birds of the fields leave for their trees, and the hens for theirs.
 */
export const LANDING_CLOSED: Hours = [676, 1020];
export const BIRDS_HOME: Hours = [612, 1030];

/**
 * The cocks crow from well before first light, in seconds since the sunrise of the day before, until
 * the sun has been up for a while: one every `sparse` seconds at first, and every `dense` at most.
 */
export const COCK_CROW = {
  from: 996,
  until: 1112,
  sparse: 8.5,
  dense: 2.6,
  /** So many of them take turns, the nearest ones; and they are heard from so far. */
  choir: 5,
  reach: { near: 14, far: 170 },
  /** Whoever loses more seconds than this at once has slept. */
  leap: 2,
} as const;

/** By then the last children who play go home, and bà Tám leaves her bed in the garden. */
export const PLAY_OVER: Hours = [656, 1020];

/** The guests of the feast say goodbye from then on, and the hosts clear the tables. */
export const FEAST_OVER: Hours = [656, 1020];

/** The ball is taken home sooner: nobody can see it any more. */
export const BALL_OVER: Hours = [624, 1020];

/** The last boats race while one still sees the post; whoever is at the paddles finishes first. */
export const RACE_OVER: Hours = [640, 1020];

/** Families are at the table at noon, and from the evening on until they go to bed. */
export const MEAL_TIMES: readonly Hours[] = [
  [214, 336],
  [602, 1020],
];

/** Flocks do not all leave at once, but within so many seconds. */
export const BIRDS_LINGER = 70;

/** Whether the time of day lies between two hours; never where the day stands still. */
export function isWithin([from, to]: Hours, hour: VillageHour | null): boolean {
  return hour !== null && hour.time >= from && hour.time < to;
}

/** On an evening on which the village has stayed up they set off within so many seconds after it. */
export const LINGERING = 80;

/** Work and play that nobody is at in the dark, also on a night on which the village stays up. */
export const BY_DAY: readonly FolkTask[] = [
  ...(['plant', 'reap', 'bundle', 'pick', 'water', 'rake'] as const),
  ...(['splash', 'swim', 'float', 'volley', 'lounge', 'play'] as const),
];

/** What time it is, and whether something keeps the village up tonight. */
export interface VillageHour {
  readonly time: number;
  readonly wakeful: boolean;
}

/** Their own share, from 0 to 1, of the time in which people like them set off. */
export const patienceOf = (seed: number): number => createRandom(seed * 131 + 7)();

export function leavesAt(task: FolkTask, seed: number, late = false): number {
  const [from, to] = GOING_HOME[late ? 'late' : BY_DAY.includes(task) ? 'outdoors' : 'street'];
  return from + (to - from) * patienceOf(seed);
}

/** When they have to go at the latest, with a way of so many seconds before them. */
export const goesBy = (seconds: number, beyond: boolean): number =>
  (beyond ? INDOORS.beyond : INDOORS.door) - seconds;
