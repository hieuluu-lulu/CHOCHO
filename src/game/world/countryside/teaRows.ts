import { riseAt, type Landscape, type Rise } from '../terrain/Landscape';
import { HILL_TOP } from './eastLayout';

/** The middles of two rows are this far apart: they nearly touch, as clipped tea does. */
export const ROW_SPACING = 1.52;
/** The innermost row of a hill is a round bush at its top. */
const FIRST = 0.55;
/** So much of a hill, from its middle outwards, is planted. */
const PLANTED = 0.93;
/** No tea grows this near to a way, round the stand at the top, or where the hill has run out. */
const WAY_ROOM = 1.05;
const TOP_ROOM = 7.6;
const LEAST_HEIGHT = 0.3;
/** Pickers get up and down the hill on lanes this wide, straight through all the rows. */
const LANE = 1.05;
/** Rows are looked over in pieces of this length, and shorter ones than this are left out. */
const PIECE = 0.32;
const SHORTEST = 1.5;
/** The end of a row is round: it is as high as the rest this far in. */
const ROUND_END = 0.62;

/**
 * Half of a row in cross-section, from its middle down to the ground: `[across, height]`. A
 * hedge as pickers clip it, flat enough on top to pluck from and round at the shoulder.
 */
export const ROW_OUTLINE = [
  [0, 0.66],
  [0.3, 0.61],
  [0.53, 0.42],
  [0.62, 0.17],
  [0.55, -0.1],
] as const;
export const ROW_HALF = 0.62;

/** A stretch of a row without a gap, between two angles round the hill, in radians. */
export interface RowRun {
  readonly from: number;
  readonly to: number;
}

export interface TeaRow {
  /** How far out it runs, in meters, before the hill's own shape is taken into account. */
  readonly out: number;
  readonly runs: readonly RowRun[];
}

/** A hill, and the lines that rows are planted along on it. */
export interface TeaGround {
  readonly rise: Rise;
  /** The way it bulges: a row is never quite a circle. */
  readonly phase: number;
  /** At these angles a lane for the pickers goes straight up. */
  readonly lanes: readonly number[];
}

export interface TeaHill extends TeaGround {
  readonly rows: readonly TeaRow[];
}

/** Whether nothing built or grown stands there. */
export type IsOpen = (x: number, z: number) => boolean;

/** What the top of a hedge is like at a spot: its height, and which way it slopes off. */
export interface Hedge {
  readonly y: number;
  readonly leanX: number;
  readonly leanZ: number;
}

const { sin, cos, PI } = Math;
const TURN = PI * 2;

/** How much farther out than in a circle a row runs at an angle: 1 for not at all. */
function bulge(angle: number, phase: number): number {
  return (
    1 +
    0.05 * sin(angle * 2 + phase) +
    0.034 * sin(angle * 3 + phase * 2.3) +
    0.014 * sin(angle * 5 + phase * 3.1)
  );
}

const meanOf = ({ halfX, halfZ }: Rise): number => (halfX + halfZ) / 2;

/** The spot at an angle round a hill, so far out as its rows go. */
export function spotOnRow(
  { rise, phase }: TeaGround,
  out: number,
  angle: number,
): [number, number] {
  const reach = (out * bulge(angle, phase)) / meanOf(rise);
  return [rise.x + cos(angle) * rise.halfX * reach, rise.z + sin(angle) * rise.halfZ * reach];
}

/** Every hill of a landscape that tea grows on. */
export function teaGrounds(rises: readonly Rise[]): readonly TeaGround[] {
  return rises
    .filter(({ hill }) => hill)
    .map((rise, index) => {
      const phase = index * 1.9 + 0.7;
      const count = rise.height > 9 ? 4 : 2;
      const lanes = Array.from(
        { length: count },
        (_, lane) => 0.62 + phase + (lane / count) * TURN,
      );
      return { rise, phase, lanes };
    });
}

/** How far out one stands between a row, counted from the top, and the next one below it. */
export function outBetween(row: number): number {
  return FIRST + (row + 0.5) * ROW_SPACING;
}

/**
 * The rows of tea on every hill of a landscape: along its curves, one close above the other, open
 * where a way, a tree or a lane for the pickers goes through. Where two hills meet, each spot
 * belongs to the higher one. Everybody who draws tea or stands in it asks here.
 */
export class TeaRows {
  readonly hills: readonly TeaHill[];
  readonly #landscape: Landscape;
  readonly #isOpen: IsOpen;

  constructor(landscape: Landscape, isOpen: IsOpen) {
    this.#landscape = landscape;
    this.#isOpen = isOpen;
    this.hills = teaGrounds(landscape.plan.rises).map((ground) => {
      const rows: TeaRow[] = [];
      for (let out = FIRST; out < meanOf(ground.rise) * PLANTED; out += ROW_SPACING)
        rows.push({ out, runs: this.#runsOf(ground, out) });
      return { ...ground, rows };
    });
  }

  /** The hedge at a spot; null between the rows and wherever none grows. */
  hedgeAt(x: number, z: number): Hedge | null {
    const hill = this.hills[this.#hillAt(x, z)];
    if (!hill) return null;
    const { rise, phase, rows } = hill;
    const mean = meanOf(rise);
    const [east, south] = [((x - rise.x) / rise.halfX) * mean, ((z - rise.z) / rise.halfZ) * mean];
    const angle = Math.atan2(south, east);
    const out = Math.hypot(east, south) / bulge(angle, phase);
    const row = rows[Math.round((out - FIRST) / ROW_SPACING)];
    if (!row) return null;
    const across = out - row.out;
    const top = heightAcross(Math.abs(across));
    if (top <= 0) return null;
    const inside = Math.max(...row.runs.map((run) => depthInRun(run, angle))) * row.out;
    const share = endShare(inside);
    if (share <= 0) return null;
    const lean = Math.min(Math.max(across / ROW_HALF, -1), 1);
    return {
      y: this.#landscape.heightAt(x, z) + top * share,
      leanX: cos(angle) * lean,
      leanZ: sin(angle) * lean,
    };
  }

  /** Whether this is tea country, hedge or the earth between two of them. */
  covers(x: number, z: number): boolean {
    const hill = this.hills[this.#hillAt(x, z)];
    return hill !== undefined && this.#isFree(hill, x, z);
  }

  /** The hill that a spot belongs to: the highest there. */
  #hillAt(x: number, z: number): number {
    let [best, highest] = [-1, LEAST_HEIGHT];
    this.hills.forEach(({ rise }, index) => {
      const height = riseAt(rise, x, z);
      if (height > highest) [best, highest] = [index, height];
    });
    return best;
  }

  #isFree({ rise }: TeaGround, x: number, z: number): boolean {
    const landscape = this.#landscape;
    const own = riseAt(rise, x, z);
    if (own < LEAST_HEIGHT || landscape.distanceToWay(x, z) < WAY_ROOM) return false;
    if (Math.hypot(x - HILL_TOP.x, z - HILL_TOP.z) < TOP_ROOM) return false;
    for (const other of landscape.plan.rises)
      if (other !== rise && riseAt(other, x, z) > own - 0.12) return false;
    return this.#isOpen(x, z);
  }

  #runsOf(hill: TeaGround, out: number): readonly RowRun[] {
    const pieces = Math.max(Math.round((out * TURN) / PIECE), 12);
    const step = TURN / pieces;
    // No lane leads up to the last bushes at the top.
    const inLane = (angle: number): boolean =>
      out > 3 && hill.lanes.some((lane) => Math.abs(aside(angle, lane)) * out < LANE / 2);
    const free = Array.from({ length: pieces }, (_, index) => {
      const angle = index * step;
      return !inLane(angle) && this.#isFree(hill, ...spotOnRow(hill, out, angle));
    });
    const first = free.indexOf(false);
    if (first < 0) return [{ from: 0, to: TURN }];
    const runs: RowRun[] = [];
    let from: number | null = null;
    for (let count = 1; count <= pieces; count += 1) {
      const index = first + count;
      const open = free[index % pieces] === true;
      if (open) from ??= index * step;
      if (open || from === null) continue;
      const to = (index - 1) * step;
      if ((to - from) * out >= SHORTEST) runs.push({ from, to });
      from = null;
    }
    return runs;
  }
}

/** How a row rises at its end: 0 at the very end, 1 where it is as high as anywhere. */
export function endShare(inside: number): number {
  if (inside >= ROUND_END) return 1;
  if (inside <= 0) return 0;
  return Math.sqrt(1 - (1 - inside / ROUND_END) ** 2);
}

/** Height of a hedge over the ground so far from its middle; 0 or less outside of it. */
function heightAcross(across: number): number {
  for (let index = 1; index < ROW_OUTLINE.length; index += 1) {
    const [from, to] = [ROW_OUTLINE[index - 1], ROW_OUTLINE[index]];
    if (!from || !to || to[0] < from[0]) break;
    if (across > to[0]) continue;
    return from[1] + ((to[1] - from[1]) * (across - from[0])) / (to[0] - from[0]);
  }
  return 0;
}

/** An angle against another, the shorter way round. */
function aside(angle: number, other: number): number {
  const turned = angle - other;
  return turned - TURN * Math.round(turned / TURN);
}

/** How far inside a run an angle is, in radians; negative outside. A run all the way has no end. */
function depthInRun({ from, to }: RowRun, angle: number): number {
  if (to - from >= TURN) return Infinity;
  const middle = (from + to) / 2;
  return (to - from) / 2 - Math.abs(aside(angle, middle));
}
