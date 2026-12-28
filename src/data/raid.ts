import { FIRST_RAIDER, GRANNY } from '../../shared/gardenRaid';

/**
 * Hái trộm rau in the garden by the dike road: the children of the village sneak in while bà Tám
 * nods off on her bamboo bed. Lengths in meters, times in seconds, speeds in meters per second.
 * The rules, with their times and points, are in `shared/gardenRaid`.
 */

/** The children who come along, in the order of their numbers in the game. */
export const RAID_KIDS = [
  { name: 'Sún', seed: 7301 },
  { name: 'Mận', seed: 7302 },
  { name: 'Cò', seed: 7303 },
] as const;
export const GRANNY_LOOK = { name: 'Bà Tám', seed: 7340 } as const;

export const villagerName = (who: number): string =>
  who === GRANNY ? GRANNY_LOOK.name : (RAID_KIDS[who - FIRST_RAIDER]?.name ?? '');

export const RAID_CONFIG = {
  /** From this close to where the children stand about one can come along. */
  join: 3.2,
  /** Whoever is so far from the garden, or stays away for so long, does not play on. */
  outside: { room: 9, far: 24, time: 14 },
  /** So close to something ripe it can be picked, and so close to the basket things go into it. */
  reach: 1.2,
  basket: 1.9,
  /** Rón rén: so fast one walks between the beds without being heard. */
  creep: 1.9,
  /** Running with empty hands, and so much slower for each thing that one carries. */
  run: 6,
  load: 0.82,
  /** Whoever watches gets hold of somebody this close; and in the garden is no faster than that. */
  grab: 1.65,
  guard: 4.7,
  /** So long somebody who was caught stands there with folded arms. */
  sorry: 2.6,
  /** How long something is told that has just happened. */
  note: 2.6,
  kid: {
    creep: 1.75,
    run: 3.75,
    /** Nobody does it all by themselves: they catch their breath for so long at the road... */
    rest: { least: 13, spread: 12 },
    /** ...and run for it when she is this near to them, and awake. */
    fear: 5.2,
  },
  granny: {
    walk: 1.45,
    chase: 4.05,
    /** She nods off for so long, and then looks round at so many places. */
    nap: { least: 5, spread: 6 },
    rounds: { least: 3, spread: 2 },
    /** She stops there for so long, and turns to this side and that. */
    look: { least: 1.6, spread: 1.6 },
    /** Getting up from the bed takes a moment, and so does it until she believes her eyes. */
    wake: 1.1,
    alarm: 0.65,
    /** She gives up after so long, or once they are out of the garden, and gets her breath back. */
    patience: 8,
    breath: 1.7,
    /** Whoever is this close to her is caught, and scolded for so long. */
    grab: 1.05,
    scold: 2.6,
  },
  /** How far, and how far to the side, she sees; behind her back only what is this near. */
  sight: { reach: 12, angle: 1.05, near: 1.6 },
  /**
   * How quickly she notices somebody in her sight, per second: on tiptoe, standing still, bent over
   * a bed, or running; and how quickly she forgets again.
   */
  notice: { creeping: 0.5, still: 0.12, picking: 0.85, running: 2.4, forget: 0.22 },
  /** Whoever runs is heard from here, also asleep and behind her back; so much a second. */
  hearing: { reach: 8.5, awake: 0.9, asleep: 0.42 },
} as const;

/** What is told of the game; the UI has the words. */
export type RaidLine =
  /** Somebody else has called for a game; the player is in it, and waits for the others. */
  | 'called'
  | 'waiting'
  /** Before they go in: the others wait for her to nod off; whoever watches shuts their eyes. */
  | 'dozing'
  | 'shutEyes'
  /** The player picks: goes in, has something in their arms, or can carry no more. */
  | 'sneak'
  | 'carry'
  | 'handsFull'
  /** Bà Tám looks this way, is as good as sure, or comes running. */
  | 'watched'
  | 'suspect'
  | 'chased'
  /** Somebody else is after them; and the way is free for all the others. */
  | 'diversion'
  /** The player was caught, and has to go back to the basket first. */
  | 'sorry'
  | 'backToBasket'
  /** Something went into the basket; somebody else was caught. */
  | 'dropped'
  | 'gotOne'
  /** The player watches, and has caught somebody. */
  | 'guard'
  | 'nabbed'
  /** Too late for this round; and too far from the garden. */
  | 'nextRound'
  | 'comeBack'
  /** The round is over, for those who picked and for whoever watched. */
  | 'full'
  | 'timeUp'
  | 'raided'
  | 'kept'
  | 'brokenOff';
