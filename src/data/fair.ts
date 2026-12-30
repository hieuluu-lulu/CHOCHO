/**
 * Đêm hội Xóm Quẹo: every other evening there is a fair on the ground beside the communal house,
 * with bài chòi, lanterns that one makes oneself, and a procession round the village with them.
 * Hours are seconds since sunrise, as in `day.ts`; lengths in meters.
 */
import { CRAFT_SHARES } from '../../shared/village';

/** Whether there is a fair in the evening of that day; the days count from 1. */
export const isFairDay = (day: number): boolean => day > 0 && day % 2 === 0;

/** From when to when, in seconds since sunrise. */
type Hours = readonly [from: number, to: number];

export const FAIR_HOURS = {
  /** It is settled by now whether there is one tonight: later on nothing changes that. */
  settled: 560,
  /** The lamps are lit, and people come from their houses one by one, each with a lantern. */
  comes: [592, 646],
  /** The stalls and the mat with the lanterns, bài chòi, and the procession. */
  open: [618, 928],
  choi: [632, 922],
  parade: [752, 880],
  /** Everybody goes home one by one, and the last of them is indoors before it dawns. */
  leaves: [930, 975],
  over: 1015,
} as const satisfies Record<string, Hours | number>;

/**
 * No thunderstorm comes up from then on, whoever wishes for one: it would last until people set out
 * for the fair, or are on their way home.
 */
export const NO_STORM_AFTER = 440;

/** How people walk there and home again: in meters per second, meters and seconds. */
export const FAIR_WALK = {
  /** Nobody sets out before this; it is settled by then that there is a fair. */
  earliest: 565,
  /** Everybody at a pace of their own; whoever would be late otherwise walks faster, up to this. */
  pace: { least: 1.18, spread: 0.3, most: 1.75 },
  /** They are there, or indoors, so much sooner than they have to be. */
  spare: 4,
  /** So close to the threshold the door is opened; whoever comes out waits a moment for it. */
  door: { near: 2.6, wait: 0.55 },
  /** Whoever is so much later than they ought to be is there at once, if nobody sees either place. */
  late: 6,
  /** If the hour leaps by more than this in a step, it is for all as if they had not been seen. */
  leap: 20,
} as const;

/** The lanterns that one can make, in the order in which they are told to others; 0 is none. */
export const LANTERN_KINDS = ['round', 'star', 'carp', 'rabbit', 'dog'] as const;
export type LanternKind = (typeof LANTERN_KINDS)[number];

/** What it takes until one of them shines. */
export const LANTERN_STEPS = ['frame', 'paper', 'paint', 'handle', 'candle'] as const;
export type LanternStep = (typeof LANTERN_STEPS)[number];

/** The one that everybody carries by the river on the evening of the story; and see above. */
export const STORY_LANTERN: LanternKind = 'round';

/** Of those that are made at the fair: with the story's own there is nothing to make. */
export const CRAFTED_KINDS = [
  ...(['star', 'carp', 'rabbit', 'dog'] as const),
] as const satisfies readonly LanternKind[];

/** By its order among the kinds, from 1; 0 for none. */
export const lanternCode = (kind: LanternKind | null): number =>
  kind === null ? 0 : LANTERN_KINDS.indexOf(kind) + 1;
export const lanternOf = (code: number): LanternKind | null => LANTERN_KINDS[code - 1] ?? null;

/** One of those that can be made. */
export type CraftedKind = (typeof CRAFTED_KINDS)[number];

/** Which kind somebody makes, and how far that is in steps: 2.5 is in the middle of the third. */
export interface Crafted {
  readonly kind: CraftedKind;
  readonly work: number;
}
/** That as one number, to be told to the others; 0 for nobody who makes one. */
export function craftCode(crafted: Crafted | null): number {
  if (!crafted) return 0;
  const share = Math.round((crafted.work / LANTERN_STEPS.length) * CRAFT_SHARES);
  return 1 + CRAFTED_KINDS.indexOf(crafted.kind) * (CRAFT_SHARES + 1) + share;
}
export function craftOf(code: number): Crafted | null {
  const kind = CRAFTED_KINDS[Math.floor((code - 1) / (CRAFT_SHARES + 1))];
  if (code < 1 || !kind) return null;
  const share = ((code - 1) % (CRAFT_SHARES + 1)) / CRAFT_SHARES;
  return { kind, work: share * LANTERN_STEPS.length };
}

export const FAIR_CONFIG = {
  /**
   * From this close one can sit down on the mat; each step takes so long, and when it shines one
   * looks at it for a moment before one gets up with it.
   */
  craft: {
    ...{ reach: 1.9, told: 5, admires: 1.6 },
    takes: { frame: 2, paper: 2, paint: 2, handle: 1.8, candle: 2.4 },
    /** So far into the last step the match is struck, and the candle burns. */
    ...{ struck: 0.3, catches: 0.62 },
  },
  /** Rước đèn: how fast it goes, and how close to it one goes along with it, for how far. */
  parade: { pace: 1.72, beside: 7, counts: 60 },
} as const;

/** What is told while one makes a lantern, or carries it; the UI has the words. */
export type LanternLine =
  /** Which one to make, before the first step; then what comes next; and it shines. */
  | 'choosing'
  | LanternStep
  | 'made'
  /** The procession is about to set off, or is on its way; one goes along; that is done. */
  | 'soon'
  | 'join'
  | 'walking'
  | 'walked'
  /** One walks along without a lantern: they are told where one makes one. */
  | 'without';
