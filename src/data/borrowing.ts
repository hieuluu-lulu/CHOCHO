/**
 * Mượn xe: how one asks for somebody else's bicycle, and what becomes of it when it is not brought
 * back. Lengths in meters, times in seconds. It costs nothing, and nothing is ever lost.
 */
export const BORROW_CONFIG = {
  /** Whoever is about within this distance hears the player ask. */
  earshot: 24,
  /** So long after the question comes the answer, and so long the player gets on. */
  answers: 1,
  mounts: 1.9,
  /** A friend has it handed over by their own window, which gets so long to say yes. */
  patience: 4,
  /** Whoever walks this far from the bicycle while they ask does not want it any more. */
  strays: 3,
  /** Got off this close to where it belongs, and it is as good as brought back. */
  home: 2.4,
  /** It is wheeled onto its stand at this pace, in so many seconds at least and at most. */
  push: { pace: 1.9, least: 0.5, most: 2 },
  /** How high that may be above or below. */
  step: 0.8,
  /** Handed back to a friend who is this close. */
  handed: 3.5,
  /**
   * This far from it one has left it behind: after so long its owner asks after it, once, and
   * after so long it is fetched home, as soon as nobody would see that.
   */
  left: { away: 14, missed: 40, fetched: 55 },
  /** A friend who is in a menu for no longer than this keeps the bicycle that they have borrowed. */
  glance: 4,
  /** How long each of the lines is to be read. */
  says: { asks: 1.6, answers: 2.6, tells: 3.4 },
} as const;

/** The ways in which people of the village say yes. */
export const LENDING_WORDS = ['bike-yes', 'bike-sure', 'bike-careful', 'bike-brakes'] as const;
