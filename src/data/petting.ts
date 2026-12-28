/** Being good to a cat, and to the hens of a yard. Meters, seconds, meters per second. */
export const PETTING_CONFIG = {
  cat: {
    /** One can stroke it from here, for so long, one stroke after another. */
    reach: 1.3,
    lasts: 3.3,
    stroke: 1.05,
    /** One steps up to it, unless it lies higher or lower than this from one's feet. */
    beside: 0.62,
    level: 0.06,
    /** Afterwards it stays where it is for a while, and it is told for so long how it liked it. */
    stays: 5,
    told: 2.6,
  },
  hens: {
    /** There have to be some as near as this; those as near as that come running. */
    reach: 5.5,
    call: 11,
    /** The grain lands so far ahead, spread over so much ground, and is gone after so long. */
    ahead: 1.55,
    spread: 0.55,
    lasts: 8,
    hurry: 2.7,
    /** With grain on the ground they are not afraid of anybody who is no closer than this. */
    bold: 0.75,
    /** How many grains there are to be seen, and how long they fly. */
    grains: 34,
    flies: 0.45,
  },
} as const;
