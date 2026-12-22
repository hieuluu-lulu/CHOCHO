import type { Bounds } from '../physics/CollisionWorld';

/** A stretch of the edge of some paving that no other paving adjoins: grass begins there. */
export interface PavingEdge {
  /** The axis the edge runs along. */
  readonly along: 'x' | 'z';
  /** Where the edge lies on the other axis. */
  readonly at: number;
  readonly from: number;
  readonly to: number;
  /** Which way is off the paving: towards larger (1) or smaller (-1) coordinates. */
  readonly outward: 1 | -1;
}

const TOUCHING = 1e-3;
/** Shorter leftovers are not worth a curb. */
const MIN_LENGTH = 0.2;

/**
 * The outline of a patchwork of paved rectangles: every stretch of an edge where no other
 * rectangle carries the paving on.
 */
export function findPavingEdges(paved: readonly Bounds[]): PavingEdge[] {
  const edges: PavingEdge[] = [];
  for (const strip of paved) {
    const sides = [
      ['z', strip.minX, strip.minZ, strip.maxZ, -1],
      ['z', strip.maxX, strip.minZ, strip.maxZ, 1],
      ['x', strip.minZ, strip.minX, strip.maxX, -1],
      ['x', strip.maxZ, strip.minX, strip.maxX, 1],
    ] as const;
    for (const [along, at, from, to, outward] of sides) {
      // What is left of the side once every neighbour's share has been cut out of it.
      let open: (readonly [number, number])[] = [[from, to]];
      for (const other of paved) {
        if (other === strip) continue;
        const [low, high, start, end] =
          along === 'z'
            ? [other.minX, other.maxX, other.minZ, other.maxZ]
            : [other.minZ, other.maxZ, other.minX, other.maxX];
        const beyond = at + outward * TOUCHING * 2;
        if (low > Math.max(at, beyond) || high < Math.min(at, beyond)) continue;
        open = open.flatMap(([a, b]) => {
          const pieces: (readonly [number, number])[] = [];
          if (start > a) pieces.push([a, Math.min(b, start)]);
          if (end < b) pieces.push([Math.max(a, end), b]);
          return pieces.filter(([c, d]) => d > c);
        });
      }
      for (const [a, b] of open) {
        if (b - a >= MIN_LENGTH) edges.push({ along, at, from: a, to: b, outward });
      }
    }
  }
  return edges;
}

/** The strip of ground of a given width just off the paving along an edge. */
export function alongEdge({ along, at, from, to, outward }: PavingEdge, width: number): Bounds {
  const [near, far] = outward === 1 ? [at, at + width] : [at - width, at];
  return along === 'z'
    ? { minX: near, maxX: far, minZ: from, maxZ: to }
    : { minX: from, maxX: to, minZ: near, maxZ: far };
}
