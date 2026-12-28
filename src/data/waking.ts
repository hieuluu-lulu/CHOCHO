/** How people wake up when somebody comes to their bed at night, in seconds and meters. */
export const WAKING = {
  /** From the first shake until they sit there and listen, and back down onto the pillow. */
  rise: 1.5,
  settle: 1.3,
  /** They stay up so long after the last word. */
  stays: 1.1,
  /** From this share of it on their eyes are open; whoever comes to the door is seen there. */
  eyes: 0.4,
  door: 0.5,
  /** A sleeper of the crowd is shaken from this close. */
  reach: 1.7,
  /** The hand that shakes somebody, and the knuckles on a door. */
  nudge: 1.15,
  knock: 1.2,
} as const;

/** How the player gets somebody to listen: they only talk, shake a sleeper, or knock. */
export type Approach = 'talk' | 'nudge' | 'knock';
