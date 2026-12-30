/**
 * What the three dogs of ông Cửu hear and see of whoever sneaks through their yard, and how they go
 * about it. Lengths in meters, times in seconds, angles in radians, speeds in meters per second;
 * doubt goes from 0 to 1, and its rates are per second. The rules of the game are in
 * `shared/sandalHeist`, what one does in it in `heist`; measured against `raid`, whose granny has
 * worse ears and better manners.
 */
export const PACK_CONFIG = {
  /** With so much doubt a dog pricks up its ears, with so little it has forgotten what for. */
  listens: { from: 0.38, until: 0.2 },
  /** It is never sure at once: its ears have been up for so long before it barks. */
  startled: 0.4,
  /**
   * How far each of them sees and how sharp its ears are. The big one is no more than a nose with a
   * bed behind it; the little one hears everything first.
   */
  dogs: {
    ven: { sight: 8, ears: 0.9 },
    khoang: { sight: 10.5, ears: 1 },
    coc: { sight: 8, ears: 1.45 },
  },
  /** So far to either side it sees; lying awake it looks round all the while. This near, everywhere. */
  sight: { angle: 1.05, round: 1.9, near: 1.3 },
  /** Slower than this somebody stands still; so fast they run for all to hear. */
  pace: { still: 0.25, tiptoe: 2.1, running: 4.6 },
  /** How quickly somebody is seen: on tiptoe, taking a pair, running; and standing still only close by. */
  seen: { tiptoe: 0.62, taking: 0.42, running: 2.6, still: 0.3, stillWithin: 2.4 },
  /** From how far and how quickly they are heard. */
  heard: {
    tiptoe: { reach: 3.2, rate: 0.4 },
    taking: { reach: 5.4, rate: 0.62 },
    running: { reach: 17, rate: 3.4 },
  },
  /** How much of that gets through to a dog that sleeps, has the fish before it, or hears a whistle. */
  dulled: { asleep: 0.35, begging: 0.16, whistled: 0.3 },
  /** Whoever runs is heard also by those: so much more of it gets through. */
  racket: 0.6,
  forgets: 0.24,
  /** A child knows how to walk without a sound. */
  child: 0.6,
  /** A pair out of the heap rustles for so long, from this close to it. */
  rustle: { lasts: 0.95, within: 1.5 },
  /** So far beyond the hole one is still heard; and so far round the hedge they come after people. */
  doorstep: 1.3,
  after: 8,
  /** The others need a moment until they are up; one that a friend's window has, so much longer. */
  joins: { least: 0.3, most: 0.9, abroad: 0.55, within: 3.5 },
  /** An alarm lasts this long at least, and then nobody is noticed for a breath. */
  alarm: { least: 1.6, mercy: 4 },
  /** The big one nods off and wakes up again. */
  naps: { least: 8, most: 13, awake: [4, 6] },
  /** A whistle turns their heads for so long, and leaves so much of their doubt. */
  whistle: { lasts: 2, leaves: 0.5 },
  /** They forget the fish only once they want it so much less than when they came for it. */
  appetite: 0.12,
  /** A child is run after to the hedge, and barked at from there for so long. */
  seesOff: { inside: 0.9, after: 1.2 },
  /** They stand round the fish in a ring, and are friends with everybody for a while afterwards. */
  treat: { ring: 0.86, content: 75 },
} as const;
