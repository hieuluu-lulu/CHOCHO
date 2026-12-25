import type { Corner, Lay, Soil } from './Soil';

/** Far from any grass: nothing but what is planted comes up in a bed. */
const DUG: Lay = [3, 0, 0];
/** A bed is heaped up in pieces about this long. */
const PIECE = 0.42;

/** A bed along X, and what its earth looks like in the furrow, on its sides and on top. */
export interface BedShape {
  readonly minX: number;
  readonly maxX: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
  readonly tints: readonly [foot: string, side: string, top: string];
}

/** From one side to the other: how far out, how high, and which of the tints lies there. */
const PROFILE = [
  [-1, -0.05, 0],
  [-0.84, 0.66, 1],
  [-0.5, 1, 2],
  [0, 0.94, 2],
  [0.5, 1, 2],
  [0.84, 0.66, 1],
  [1, -0.05, 0],
] as const;

/** Heaps up a bed by hand: no two spots of it are quite as high. */
export function heapBed(
  soil: Soil,
  { minX, maxX, z, width, height, tints }: BedShape,
  random: () => number,
): void {
  const pieces = Math.max(Math.round((maxX - minX) / PIECE), 4);
  const half = width / 2;
  const rows = Array.from({ length: pieces + 1 }, (_, piece) => {
    // Rounded off towards both ends, where it runs out into the path.
    const inward = Math.min(piece, pieces - piece);
    const [tall, wide] = inward === 0 ? [-0.05, 0.78] : inward === 1 ? [0.92, 0.95] : [1, 1];
    const x = minX + ((maxX - minX) * piece) / pieces;
    return PROFILE.map(([aside, up, tint]): Corner => {
      const foot = up < 0 || inward === 0;
      return {
        at: [
          x + (random() - 0.5) * 0.12,
          foot ? -0.01 : height * up * tall + (random() - 0.5) * 0.035,
          z + aside * half * wide + (random() - 0.5) * 0.07,
        ],
        lay: DUG,
        tint: tints[foot ? 0 : tint],
      };
    });
  });
  rows.forEach((row, piece) => {
    const next = rows[piece + 1];
    if (!next) return;
    row.forEach((corner, column) => {
      const [beside, across, ahead] = [row[column + 1], next[column + 1], next[column]];
      if (beside && across && ahead) soil.quad(corner, beside, across, ahead);
    });
  });
}
