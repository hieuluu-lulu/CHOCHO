import { FIRST_KID } from '../../shared/hideAndSeek';
import type { FolkPlacement } from './folk';

/**
 * Trốn tìm at the market: whoever hides puts on what the people of the market wear and stands
 * among them. Lengths in meters, times in seconds, speeds in meters per second. The rules, with
 * their times and points, are in `shared/hideAndSeek`.
 */

/** The children who play along, in the order of their numbers in the game. */
export const HIDE_KIDS = [
  { name: 'Bin', seed: 7203 },
  { name: 'Thơm', seed: 7208 },
  { name: 'Tủn', seed: 7214 },
  { name: 'Còi', seed: 7219 },
] as const;

export const kidName = (who: number): string => HIDE_KIDS[who - FIRST_KID]?.name ?? '';

type Guise = Pick<FolkPlacement, 'task' | 'seed' | 'old' | 'hold' | 'hat'>;

/** Who one can pass oneself off as, `GUISE_COUNT` of them. Told by number, from 1 on; 0 is oneself. */
export const GUISES: readonly Guise[] = [
  { task: 'chat', seed: 7101, hold: 'basket' },
  { task: 'chat', seed: 7102, hold: 'bag', old: true },
  { task: 'chat', seed: 7103, hold: 'basket', hat: 'leaf' },
  { task: 'sweep', seed: 7104, hold: 'broom' },
  { task: 'chat', seed: 7105 },
  { task: 'chat', seed: 7106, hold: 'bag' },
  { task: 'chat', seed: 7107, hold: 'basket', old: true },
  { task: 'carry', seed: 7108, hold: 'pole', hat: 'leaf' },
  { task: 'chat', seed: 7109, hold: 'bag', hat: 'leaf' },
  { task: 'chat', seed: 7110, hold: 'basket', hat: 'scarf' },
  { task: 'chat', seed: 7111, old: true },
  { task: 'chat', seed: 7112, hold: 'bag', hat: 'cap' },
];

export const HIDE_CONFIG = {
  /** From this close to where the children stand about one can ask them for a game. */
  join: 2.6,
  /** Whoever is so far outside the market, or stays out there for so long, does not play on. */
  outside: { far: 14, time: 8 },
  /** Whoever seeks points at somebody this close, no farther off to the side than this. */
  point: { reach: 2.5, angle: 1.05, rest: 0.9 },
  /** Dressed up one walks as people at a market do. Faster than this nobody is taken in. */
  stroll: 1.15,
  hurry: 2,
  /** So long one has to come to a walk who dresses up on the run. */
  grace: 0.6,
  /** How long it takes until one can dress up again after having been seen through. */
  undone: 1.2,
  /** How long something is told that has just happened. */
  note: 2.4,
  /** The children: how fast they run and walk, and how long they are beside themselves with joy. */
  kid: { run: 3.6, walk: 1.5, joy: 2.2 },
  /** Hidden, they cannot keep still for ever: so often one giggles, looks about, or toots. */
  tell: { every: 7.5, time: 1.3, toot: 26 },
  /** A child that seeks: how far, and how far to the side, it sees. */
  sight: { reach: 9.5, angle: 1.15, near: 1.7 },
  /**
   * How quickly it grows suspicious of somebody it sees, per second: of somebody undisguised, on
   * the move, or standing where nobody else stands; whatever they do, and once out of sight.
   */
  doubt: {
    ...{ plain: 1.5, moving: 0.1, alone: 0.13, still: 0.085, forget: 0.03 },
    /** With somebody of the market this close nobody stands alone. */
    company: 2.3,
    /** Whoever toots nearby is heard from here, and wondered about. */
    toot: { hears: 14, adds: 0.12 },
  },
  /** It stops at a place for so long to look about, and points at whoever it is sure of. */
  search: { least: 1.5, spread: 1.4, chance: 0.55, reach: 1.5, accuse: 0.22 },
} as const;

/** What is told of the game; the UI has the words. */
export type HideLine =
  /** Somebody else has called for a game; the player is in it, and waits for the others. */
  | 'called'
  | 'waiting'
  /** The player counts; the others hide, the player among them, undisguised or not. */
  | 'counting'
  | 'dressUp'
  | 'blendIn'
  /** The player looks for them, was wrong, or has found one of them. */
  | 'seek'
  | 'wrong'
  | 'spotted'
  /** The player hides, and nobody minds them; is looked at; or as good as found. */
  | 'hidden'
  | 'watched'
  | 'suspect'
  | 'seenThrough'
  /** The player was found, and helps to look for the others. */
  | 'caught'
  | 'help'
  /** Too late for this round; and too far from the market. */
  | 'nextRound'
  | 'comeBack'
  /** The round is over. */
  | 'allFound'
  | 'timeUp'
  | 'gotAway'
  | 'gotCaught'
  | 'brokenOff';
