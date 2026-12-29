import type { MealKind } from './feast';

/**
 * Chơi mệt thì về nhà ăn cơm: how long a belly lasts, and what fills it again. Shares of a full one,
 * times in seconds. Nobody comes to harm by it: whoever is worn out cannot run, that is all.
 */
export const APPETITE_CONFIG = {
  /** It lasts for so long at an easy pace; and it empties so much faster at a run, or pedalling. */
  lasts: 720,
  running: { from: 4.2, times: 1.8 },
  /** Fuller than this nothing is told of it; from here on one hears it rumble. */
  shown: 0.6,
  hungry: 0.34,
  /** With none of it left the belly says so again every so often. */
  again: 50,
  /** One holds it for so long while it does. */
  holds: 2.2,
  says: 4.5,
  /** What each thing is good for: a mouthful at a table, a bowl of tàu hũ, an orange. */
  mouthful: 0.12,
  tofu: 0.12,
  orange: 0.25,
  /** Whoever wakes up is no hungrier than this. */
  morning: 0.7,
  /**
   * Mother eats along: she walks to the table and turns this fast, sits down in so many seconds,
   * takes a mouthful every so often, and gets up so long after the player.
   */
  company: { walk: 1.35, turn: 5, sits: 0.7, bites: 2.6, lingers: 1.2 },
} as const;

/** Cơm nhà: what there is for dinner at home, in the order in which it gets into the bowl. */
export const DINNER: MealKind = {
  id: 'meal',
  begins: 'dine',
  dishes: ['pork', 'soup', 'salad'],
  reach: 1.35,
};
