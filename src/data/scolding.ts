/**
 * Bị dân làng la: what the people of the village put up with, and what not. Lengths in meters,
 * times in seconds. Nobody is ever hit or caught for it; they shout, and in the end mother hears.
 */

/** What grows in a field that is somebody's living. */
export const FIELD_CROPS = ['greens', 'rice', 'tea'] as const;
export type FieldCrop = (typeof FIELD_CROPS)[number];

/** What one is told off for: trampled crops, and mischief among people. */
export type Mischief = FieldCrop | 'sandal' | 'crash' | 'bell' | 'dog' | 'hens' | 'herd' | 'soaked';

/** Who does the telling off, by how one speaks to them; `me` is the player's mother. */
export type Scolder = 'co' | 'chu' | 'ba' | 'ong' | 'thay' | 'me';

export const TRAMPLE_CONFIG = {
  /** What a meter through a crop does to it: on tiptoe or walking, at a run, on wheels. */
  walk: 1,
  run: 1.7,
  ride: 2.6,
  /** From this speed on it is a run. */
  running: 3.6,
  /** So much of it and somebody has had enough; one gets over so much of it in a second. */
  enough: 4.5,
  heals: 0.7,
  /** Leaves fly up every so many meters. */
  scatter: 0.85,
  /** Whoever is put down somewhere else in one step has not walked there. */
  leap: 3,
  /** A farmer sees it from this far off, over all that is flat. */
  seen: 62,
} as const;

/** How often mischief is let pass within `memory`, and from how far off somebody minds it. */
export const MISCHIEF: Readonly<
  Record<Exclude<Mischief, FieldCrop>, { readonly times: number; readonly seen: number }>
> = {
  sandal: { times: 2, seen: 12 },
  crash: { times: 1, seen: 14 },
  bell: { times: 6, seen: 9 },
  dog: { times: 3, seen: 13 },
  hens: { times: 3, seen: 20 },
  herd: { times: 1, seen: 70 },
  /** A bicycle that somebody has lent the player, left in the water. */
  soaked: { times: 1, seen: 40 },
};
/** So long each of these is remembered. */
export const MISCHIEF_MEMORY = 24;

export const SCOLD_CONFIG = {
  /** A telling off takes so long, and the next one comes no sooner than this after it. */
  lasts: 4.2,
  rest: 5.5,
  /** Behave for so long and it is forgotten. */
  forgets: 80,
  /** From the second time on they come closer, this far at most and no nearer than that. */
  comes: { step: 2.4, apart: 2.6, least: 0.7 },
  /** After so many times mother is told. */
  telling: 3,
  /** Mother has something to say about it from this close, once one comes home. */
  mother: { reach: 3.6, lasts: 5 },
  /** One can say sorry from this close, which takes so long; and so much later it is all right. */
  sorry: { reach: 3.4, lasts: 2.8, nods: 1.5, thanks: 3.4 },
  /** Whoever is shouted at is startled for this long. */
  startle: 0.55,
} as const;

/** Somebody tells the player off: who, what for, and for the how-manieth time. */
export interface ScoldView {
  readonly who: Scolder;
  /** `told`: mother has heard of it; `forgiven`: it is all right again. */
  readonly about: Mischief | 'told' | 'forgiven';
  readonly level: number;
}
