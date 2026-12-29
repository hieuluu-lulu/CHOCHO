import { isFields, isWhole, type Fields } from './reading.ts';
import { across, createTable, line, step, turn, upwards, type Row } from './table.ts';
import { NO } from './footballMatch.ts';

/**
 * What the windows of a match tell each other of the ball. One of them works out what it does, and
 * the three children with it, and says so some twenty times a second. The others show that; what
 * their own player does with the ball they show at once, and ask for it with a `Boot`.
 */

/** Frames in a second. */
export const PITCH_RATE = 20;

const speed = line(-60, 60);
/** One more than somebody's number; 0 for nobody. */
const somebody = step(NO + 1);
const count = step(1e9);
/** What a child does just now: any of `KID_DOES`, added up. */
const does = step(15);
export const KID_DOES = { kicks: 1, calls: 2, left: 4, right: 8 } as const;

export const PITCH_TABLE = createTable({
  /** Seconds on the clock of whoever tells it. */
  time: line(0, 1e7),
  x: across,
  y: upwards,
  z: across,
  vx: speed,
  vy: speed,
  vz: speed,
  /** Who has the ball, and who had it before it flew. */
  holder: somebody,
  last: somebody,
  /** Goes up whenever somebody else has the ball, or it is kicked. */
  flight: count,
  teoX: across,
  teoZ: across,
  teoFacing: turn,
  teoSpeed: line(0, 20),
  teoDoes: does,
  bomX: across,
  bomZ: across,
  bomFacing: turn,
  bomSpeed: line(0, 20),
  bomDoes: does,
  noX: across,
  noZ: across,
  noFacing: turn,
  noSpeed: line(0, 20),
  noDoes: does,
});
export type PitchRow = Row<(typeof PITCH_TABLE.fields)[number]>;

export interface PitchFrame {
  readonly row: Readonly<PitchRow>;
  /** The last boot that has got there, by the place of whoever has sent it: it is in this frame. */
  readonly heard: ReadonlyMap<number, number>;
}

/** `ping` only measures the way there and back; who calls wants the ball from Tèo. */
export const BOOT_ACTS = ['ping', 'touch', 'kick', 'call'] as const;
export type BootAct = (typeof BOOT_ACTS)[number];

export const BOOT_TABLE = createTable({
  /** One of `BOOT_ACTS`, by its order there. */
  act: step(BOOT_ACTS.length - 1),
  /** Counts the boots of this window. */
  number: count,
  /** Where the ball was in this window, and how it flew from there. */
  x: across,
  y: upwards,
  z: across,
  vx: speed,
  vy: speed,
  vz: speed,
  /** How long this takes to get there, as far as the window knows, in seconds. */
  lag: line(0, 1),
});
/** What somebody has done with the ball in their own window. */
export type Boot = Row<(typeof BOOT_TABLE.fields)[number]>;

/** People who play at once, and a few who have only just left. */
const MOST_HEARD = 16;

export const writeFrame = ({ row, heard }: PitchFrame): { row: number[]; heard: number[][] } => ({
  row: PITCH_TABLE.write(row),
  heard: [...heard].slice(-MOST_HEARD),
});

export function readFrame(sent: Fields): PitchFrame | null {
  const row = PITCH_TABLE.read(sent.row);
  if (!row || !Array.isArray(sent.heard) || sent.heard.length > MOST_HEARD) return null;
  const heard = new Map<number, number>();
  for (const pair of sent.heard as readonly unknown[]) {
    if (!Array.isArray(pair) || pair.length !== 2) return null;
    const [seat, number] = pair as readonly unknown[];
    if (!isWhole(seat, NO) || !isWhole(number, 1e9)) return null;
    heard.set(seat, number);
  }
  return { row, heard };
}

export const readBoot = (sent: Fields): Boot | null =>
  isFields(sent) ? BOOT_TABLE.read(sent.row) : null;

/** From this far off the ball can be made out; and frames that a room tells in a second, in all. */
const SEEN_FROM = 75;
const MOST = 480;

/**
 * Of every how many frames somebody who only looks on is told one; 0 for none. Whoever plays is
 * told all of them. `others` is how many look on, and `players` how many play.
 */
export function framesFor(distance: number, others: number, players: number): number {
  if (distance > SEEN_FROM) return 0;
  const left = Math.max(MOST - players * PITCH_RATE, PITCH_RATE);
  return Math.max(Math.ceil((others * PITCH_RATE) / left), 2);
}
