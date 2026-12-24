/**
 * Lễ Phật: what one does at the pagoda, slowly and with both hands. Times in seconds, lengths in
 * meters.
 */

/** Incense at the burner in the court, bows before the altar, and an offering on its table. */
export const RITES = ['incense', 'prayer', 'offering'] as const;
export type Rite = (typeof RITES)[number];

export const WORSHIP_CONFIG = {
  reach: 1.7,
  /** Three sticks, three bows on one's feet, three on one's knees. */
  bows: 3,
  /** The sticks are lit, one bows with them, and puts them into the sand. */
  light: 1.7,
  /** When the flame is shaken out: nobody blows at incense. */
  shaken: 0.72,
  greet: 1.35,
  plant: 1,
  /** Down onto the cushion, all the way to the floor and back up, and up again at the end. */
  kneel: 0.8,
  prostrate: 2.3,
  rise: 0.7,
  /** The tray is raised to the brow, and put down on the table. */
  raise: 1.9,
  place: 1,
} as const;
