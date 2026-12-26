import { readSitting, writeSitting, type Sitting } from './boardGame.ts';
import { readMotion, writeMotion, type Motion } from './motion.ts';
import type { Table } from './table.ts';
import {
  BOAT_COUNT,
  BOAT_TABLE,
  DOG_COUNT,
  DOG_TABLE,
  FERRY_TABLE,
  SANDAL_COUNT,
  SANDAL_TABLE,
  type BoatRow,
  type DogRow,
  type FerryRow,
  type SandalRow,
} from './village.ts';

/** Everything that a window tells the others, some twenty times a second. */
export interface Report {
  readonly motion: Readonly<Motion>;
  /** The dogs that this window keeps. */
  readonly dogs: readonly Readonly<DogRow>[];
  /** Both of the player's sandals; empty while they are on their feet. */
  readonly sandals: readonly Readonly<SandalRow>[];
  /** Null unless this window keeps the ferry. */
  readonly ferry: Readonly<FerryRow> | null;
  /** All boats of the river, in their order; empty unless this window keeps the ferry. */
  readonly boats: readonly Readonly<BoatRow>[];
  /** The game of ô ăn quan as it stands with the player; null while they do not sit at it. */
  readonly board: Sitting | null;
}

/** As it is sent: what there is nothing to say of is left out. */
export function writeReport(report: Report): Record<string, unknown> {
  const { motion, dogs, sandals, ferry, boats, board } = report;
  return {
    motion: writeMotion(motion),
    ...(dogs.length > 0 && { dogs: dogs.map(DOG_TABLE.write) }),
    ...(sandals.length > 0 && { sandals: sandals.map(SANDAL_TABLE.write) }),
    ...(ferry && { ferry: FERRY_TABLE.write(ferry) }),
    ...(boats.length > 0 && { boats: boats.map(BOAT_TABLE.write) }),
    ...(board && { board: writeSitting(board) }),
  };
}

/** Reads a list of rows, none if it was left out. Null if anything is wrong with it. */
function readRows<Field extends string>(
  table: Table<Field>,
  sent: unknown,
  most: number,
): Record<Field, number>[] | null {
  if (sent === undefined) return [];
  if (!Array.isArray(sent) || sent.length > most) return null;
  const rows = sent.map((row) => table.read(row)).filter((row) => row !== null);
  return rows.length === sent.length ? rows : null;
}

/** Null unless all of it is as it should be. */
export function readReport(sent: Readonly<Record<string, unknown>>): Report | null {
  const motion = readMotion(sent.motion);
  const dogs = readRows(DOG_TABLE, sent.dogs, DOG_COUNT);
  const sandals = readRows(SANDAL_TABLE, sent.sandals, SANDAL_COUNT);
  const ferry = sent.ferry === undefined ? null : FERRY_TABLE.read(sent.ferry);
  const boats = readRows(BOAT_TABLE, sent.boats, BOAT_COUNT);
  const board = sent.board === undefined ? null : readSitting(sent.board);
  if (!motion || !dogs || !sandals || !boats) return null;
  if (sent.ferry !== undefined && !ferry) return null;
  if (sent.board !== undefined && !board) return null;
  return { motion, dogs, sandals, ferry, boats, board };
}

/** A report of nothing but how somebody looks. */
export function reportOf(motion: Readonly<Motion>): Report {
  return { motion, dogs: [], sandals: [], ferry: null, boats: [], board: null };
}
