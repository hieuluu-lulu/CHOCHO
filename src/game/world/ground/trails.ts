import type { Bounds } from '../../physics/CollisionWorld';

/** A rectangle of the ground, on level land that may lie higher than the rest: `level`. */
export interface Strip extends Bounds {
  readonly level?: number;
  /** A yard, on which nobody drives: no wheels have run along its edges. */
  readonly yard?: boolean;
}

/** A worn patch of bare earth. */
export type Patch = readonly [x: number, z: number, radiusX: number, radiusZ: number];

/** Every edge runs along one axis: where it lies across it, and from where to where it goes. */
interface Edge {
  readonly alongX: boolean;
  readonly at: number;
  readonly from: number;
  readonly to: number;
}

/** Just beyond an edge, and what still counts as the same level. */
const BEYOND = 0.02;

/**
 * How far in from its edge a spot of trodden ground lies, in meters, and negative beside it. Lanes
 * that touch are one piece of ground, so that none of them ends where another one begins; nor do
 * they where the paving begins.
 */
export function trailOf(
  strips: readonly Strip[],
  paved: readonly Strip[],
  patches: readonly Patch[],
): (x: number, z: number) => number {
  const edges = strips.flatMap((strip) => openEdges(strip, [...strips, ...paved]));
  // This is asked for tens of thousands of spots, of hundreds of edges each: squares will do.
  const [alongX, alongZ] = [true, false].map((way) => edges.filter((edge) => edge.alongX === way));
  const away = (of: readonly Edge[], beside: number, along: number, least: number): number => {
    let nearest = least;
    for (const edge of of) {
      const across = beside - edge.at;
      if (across * across >= nearest) continue;
      const beyond = along < edge.from ? edge.from - along : along > edge.to ? along - edge.to : 0;
      const square = across * across + beyond * beyond;
      if (square < nearest) nearest = square;
    }
    return nearest;
  };
  return (x, z) => {
    let into = -Infinity;
    for (const [middleX, middleZ, radiusX, radiusZ] of patches) {
      const away = Math.hypot((x - middleX) / radiusX, (z - middleZ) / radiusZ);
      into = Math.max(into, (1 - away) * Math.min(radiusX, radiusZ));
    }
    const nearest = Math.sqrt(away(alongZ ?? [], x, z, away(alongX ?? [], z, x, Infinity)));
    const inside = strips.some((strip) => isWithin(strip, x, z));
    return Math.max(into, inside ? nearest : -nearest);
  };
}

const isWithin = ({ minX, maxX, minZ, maxZ }: Bounds, x: number, z: number): boolean =>
  x >= minX && x <= maxX && z >= minZ && z <= maxZ;

/** The parts of a strip's four sides that nothing else of the ground touches. */
function openEdges(strip: Strip, others: readonly Strip[]): Edge[] {
  const { minX, maxX, minZ, maxZ } = strip;
  const neighbours = others.filter((other) => other !== strip);
  return (
    [
      [true, minZ, -BEYOND, minX, maxX],
      [true, maxZ, BEYOND, minX, maxX],
      [false, minX, -BEYOND, minZ, maxZ],
      [false, maxX, BEYOND, minZ, maxZ],
    ] as const
  ).flatMap(([alongX, at, beyond, from, to]) => {
    let open: (readonly [number, number])[] = [[from, to]];
    for (const other of neighbours) {
      const [low, high, start, end] = alongX
        ? [other.minZ, other.maxZ, other.minX, other.maxX]
        : [other.minX, other.maxX, other.minZ, other.maxZ];
      if (at + beyond < low || at + beyond > high) continue;
      open = open.flatMap(([left, right]) =>
        [[left, Math.min(right, start)] as const, [Math.max(left, end), right] as const].filter(
          ([a, b]) => b - a > BEYOND,
        ),
      );
    }
    return open.map(([left, right]) => ({ alongX, at, from: left, to: right }));
  });
}
