import { copyMotion, createMotion, mixMotion, type Motion } from '../../shared/motion';
import type { Sitting } from '../../shared/boardGame';
import type { Report } from '../../shared/report';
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
} from '../../shared/village';

/** A jump of this many meters between two reports is one: back at the gate, not a very fast run. */
const LEAP = 4;

/** What a friend's window told of one moment, in one piece that is used over and over. */
export interface Moment {
  readonly motion: Motion;
  /** A row for every dog; only those with `kept` set were told of. */
  readonly dogs: readonly DogRow[];
  readonly kept: boolean[];
  /** Both of their sandals: worn, where nothing was told of them. */
  readonly sandals: readonly SandalRow[];
  readonly ferry: FerryRow;
  hasFerry: boolean;
  /** The boats of the river, if they were told of. */
  readonly boats: readonly BoatRow[];
  hasBoats: boolean;
  /** The game that they sit at; null while they do not. */
  board: Sitting | null;
}

export function createMoment(): Moment {
  return {
    motion: createMotion(),
    dogs: Array.from({ length: DOG_COUNT }, DOG_TABLE.create),
    kept: Array.from({ length: DOG_COUNT }, () => false),
    sandals: Array.from({ length: SANDAL_COUNT }, SANDAL_TABLE.create),
    ferry: FERRY_TABLE.create(),
    hasFerry: false,
    boats: Array.from({ length: BOAT_COUNT }, BOAT_TABLE.create),
    hasBoats: false,
    board: null,
  };
}

export function writeMoment(report: Report, to: Moment): void {
  copyMotion(report.motion, to.motion);
  to.board = report.board;
  to.kept.fill(false);
  for (const row of report.dogs) {
    const slot = to.dogs[row.dog];
    if (!slot) continue;
    DOG_TABLE.copy(row, slot);
    to.kept[row.dog] = true;
  }
  to.sandals.forEach((slot, index) => {
    const told = report.sandals[index];
    if (told) SANDAL_TABLE.copy(told, slot);
    else slot.state = 0;
  });
  to.hasFerry = report.ferry !== null;
  if (report.ferry) FERRY_TABLE.copy(report.ferry, to.ferry);
  to.hasBoats = report.boats.length === to.boats.length;
  if (!to.hasBoats) return;
  to.boats.forEach((slot, index) => {
    const told = report.boats[index];
    if (told) BOAT_TABLE.copy(told, slot);
  });
}

/** A leap is not a flight across the village: they are here, and then they are there. */
function shareOf(
  from: { readonly x: number; readonly z: number },
  to: { readonly x: number; readonly z: number },
  share: number,
): number {
  return Math.hypot(to.x - from.x, to.z - from.z) > LEAP ? Math.floor(share) : share;
}

/** Writes into `out` how things were at `share`, 0 to 1, of the way between two moments. */
export function mixMoments(
  from: Readonly<Moment>,
  to: Readonly<Moment>,
  share: number,
  out: Moment,
): void {
  mixMotion(from.motion, to.motion, shareOf(from.motion, to.motion, share), out.motion);
  out.dogs.forEach((row, index) => {
    const [before, after] = [from.dogs[index], to.dogs[index]];
    const [was, is] = [from.kept[index] === true, to.kept[index] === true];
    out.kept[index] = is;
    if (!before || !after || !is) return;
    if (was) DOG_TABLE.mix(before, after, shareOf(before, after, share), row);
    else DOG_TABLE.copy(after, row);
  });
  out.sandals.forEach((row, index) => {
    const [before, after] = [from.sandals[index], to.sandals[index]];
    if (!before || !after) return;
    // From the foot it goes at once to wherever it is, and at once back onto it.
    const worn = before.state === 0 || after.state === 0;
    SANDAL_TABLE.mix(before, after, worn ? Math.floor(share) : share, row);
  });
  mixBoats(from, to, share, out);
  out.board = to.board;
  out.hasFerry = to.hasFerry;
  if (!to.hasFerry) return;
  // Another crossing begins at its own beginning.
  const same = from.hasFerry && from.ferry.trip === to.ferry.trip;
  const still = same && from.ferry.crossing === to.ferry.crossing;
  if (still) FERRY_TABLE.mix(from.ferry, to.ferry, share, out.ferry);
  else FERRY_TABLE.copy(to.ferry, out.ferry);
}

function mixBoats(from: Readonly<Moment>, to: Readonly<Moment>, share: number, out: Moment): void {
  out.hasBoats = to.hasBoats;
  if (!to.hasBoats) return;
  out.boats.forEach((row, index) => {
    const [before, after] = [from.boats[index], to.boats[index]];
    if (!before || !after) return;
    BOAT_TABLE.mix(before, after, from.hasBoats ? shareOf(before, after, share) : 1, row);
    // Round once, or onto another way: there is nothing in between.
    if (Math.abs(after.along - before.along) > LEAP) row.along = after.along;
  });
}
