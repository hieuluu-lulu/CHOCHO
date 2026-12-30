import { FIRST_HELPER } from '../../shared/sandalHeist';

/**
 * Lấy lại dép, at the house of ông Cửu among the paddies: his three dogs have carried off the sandals
 * of half the village. Lengths in meters, times in seconds, speeds in meters per second. The rules,
 * with their times and points, are in `shared/sandalHeist`.
 */

/** The children who help somebody who is alone, by their numbers in the game. */
export const HEIST_KIDS = [
  { name: 'Cu Lì', seed: 8801 },
  { name: 'Bé Rơm', seed: 8802 },
] as const;

/** Those who stand on the path with one foot bare, and wait for what is brought back. */
export const HEIST_VICTIMS = [
  { name: 'Mệ Nậy', seed: 8811 },
  { name: 'O Lụa', seed: 8812 },
  { name: 'Dượng Thể', seed: 8813 },
] as const;

export const helperName = (who: number): string => HEIST_KIDS[who - FIRST_HELPER]?.name ?? '';

export const HEIST_CONFIG = {
  /** From this close to where they gather one can come along. */
  join: 3.2,
  /** Whoever is so far from the yard, or stays away for so long, does not play on. */
  outside: { room: 14, far: 40, time: 20 },
  /** So close to the gate one lures the dogs, and so close to the bricks one keeps watch. */
  lure: 2.2,
  watch: 1.7,
  /** So close to a pair it can be taken, and so close to the basket things go into it. */
  reach: 1.05,
  basket: 1.9,
  /** Rón rén: so fast one walks in the yard without being heard. */
  creep: 1.9,
  /** On all fours through the hole in the hedge. */
  crawl: 1.3,
  /** Running with empty hands, and so much slower for each pair that one carries. */
  run: 6,
  load: 0.55,
  /** How long something is told that has just happened. */
  note: 2.6,
  /** From so much on each of the dogs wants the fish, by their order in the pack; see `YARD_DOGS`. */
  wants: { ven: 0.72, khoang: 0.36, coc: 0.22 },
  /** At the edge of a post one is still at it for so much farther. */
  edge: 0.4,
  /** The dogs are told of from here: one pricks up its ears, and is as good as sure. */
  noticed: { listens: 0.12, sure: 0.6 },
  kid: {
    /** On tiptoe, and at a run; so much slower for each pair. While all is quiet they take two. */
    second: 0.8,
    creep: 1.7,
    run: 3.7,
    load: 0.35,
    /** So long the player is at a post until its child gives it up, and has left it until it is back. */
    yields: 1.2,
    returns: 2.4,
    /**
     * With something in the basket they catch their breath for so long, and for so much longer when
     * they were seen and nobody has whistled: one does not like to go in there unwarned.
     */
    rest: { least: 14, spread: 8, longer: 60 },
    /** A child that the dogs have run out of the yard needs so long until it dares to go in again. */
    scared: { least: 8, spread: 6 },
    /** At the hole they look for so long whether the dogs are really busy, and at least so many. */
    peer: 0.8,
    busy: 2,
    /** A whistle turns the dogs' heads for so long. */
    turned: 2.2,
    /**
     * At the gate the fish is waved again as soon as the dogs want it less than this. Now and then
     * a child looks at something else for so long, and the dogs go home; and once in a while it is
     * great fun, and one wave too many.
     */
    lure: {
      keeps: { least: 0.4, spread: 0.12 },
      dreams: { chance: 0.1, least: 4, spread: 7 },
      overdoes: 0.008,
      rest: { least: 0.42, spread: 0.3 },
    },
    /** On the bricks a dog that listens is noticed after so long, and now and then late. */
    watch: { least: 0.3, spread: 0.6, late: { chance: 0.25, least: 1.5, spread: 1 } },
    /** Once the dogs have calmed down everybody waits for so long. */
    calm: 1.4,
    /** So long they jump for joy, or hold their heads. */
    joy: 2.4,
  },
  victim: {
    /** A sandal is put on, and one is glad of it, for so long. */
    shoeing: 1.7,
    joy: 2.6,
    /** On one foot they hop to and fro: so far, so fast, every so often. */
    hop: { reach: 0.55, pace: 0.85, least: 3.5, spread: 5 },
    /** Whoever comes this near is told of the sandals, every so often, for so long. */
    wails: { reach: 6, least: 9, spread: 8, time: 3.4 },
  },
} as const;

/** What is told of the game; the UI has the words. */
export type HeistLine =
  /** Somebody else has called for a game; the player is in it, and waits for the others. */
  | 'called'
  | 'waiting'
  /** Everybody goes to their post. */
  | 'ready'
  /** The player goes for the sandals: round to the hole in the hedge; on tiptoe to the heap. */
  | 'sneak'
  | 'inYard'
  | 'carry'
  | 'handsFull'
  /** A dog pricks up its ears, is as good as sure, or comes running. */
  | 'listening'
  | 'suspect'
  | 'chased'
  | 'bitten'
  /** At the gate: with the dogs not there yet, there, or about to lose their temper. */
  | 'lure'
  | 'lured'
  | 'tooMuch'
  | 'bolted'
  /** On the bricks: all is quiet, a dog has heard something, and the player has whistled. */
  | 'watch'
  | 'warn'
  | 'whistled'
  /** What has just become of somebody else. */
  | 'gotOne'
  | 'spotted'
  | 'warned'
  /** Something went into the basket. */
  | 'dropped'
  | 'brought'
  /** Too late for this round; and too far from the yard. */
  | 'nextRound'
  | 'comeBack'
  /** The round is over. */
  | 'full'
  | 'timeUp'
  | 'brokenOff';
