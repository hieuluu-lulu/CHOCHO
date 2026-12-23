/**
 * A road across the country: a line of corners that it runs round in curves, at a height above
 * the fields, with banks that fall off to either side. A dyke is a high one.
 */
export interface Way {
  readonly id: string;
  /** Corners of its middle line, each with the height of its surface. */
  readonly nodes: readonly (readonly [x: number, z: number, y: number])[];
  readonly width: number;
  /** How steeply its banks fall off, in meters per meter. */
  readonly bank: number;
}

/** A point of the middle line, with the direction in which it runs on. */
export interface Station {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Unit vector along the way. */
  readonly alongX: number;
  readonly alongZ: number;
}

/** Stations of a way stand about this far apart. */
const SPACING = 1.8;

/** The middle line of a way as a chain of closely spaced stations, curved round its corners. */
export function stationsOf({ nodes }: Way): Station[] {
  const points: [x: number, z: number, y: number][] = [];
  for (let index = 0; index + 1 < nodes.length; index += 1) {
    const [from, to] = [nodes[index], nodes[index + 1]];
    if (!from || !to) continue;
    const before = nodes[index - 1] ?? from;
    const after = nodes[index + 2] ?? to;
    const steps = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / SPACING));
    for (let step = 0; step < steps; step += 1) {
      const t = step / steps;
      points.push([
        curve(before[0], from[0], to[0], after[0], t),
        curve(before[1], from[1], to[1], after[1], t),
        // A slope runs through its corners as well, but never swings beyond them.
        clamp(curve(before[2], from[2], to[2], after[2], t), from[2], to[2]),
      ]);
    }
  }
  const last = nodes.at(-1);
  if (last) points.push([...last]);
  return points.map(([x, z, y], index) => {
    const [fromX, fromZ] = points[Math.max(index - 1, 0)] ?? [x, z];
    const [toX, toZ] = points[Math.min(index + 1, points.length - 1)] ?? [x, z];
    const length = Math.max(Math.hypot(toX - fromX, toZ - fromZ), 1e-6);
    return { x, y, z, alongX: (toX - fromX) / length, alongZ: (toZ - fromZ) / length };
  });
}

const clamp = (value: number, one: number, other: number): number =>
  Math.min(Math.max(value, Math.min(one, other)), Math.max(one, other));

/** Catmull-Rom: through `b` and `c`, heading for them from `a` and on to `d`. */
function curve(a: number, b: number, c: number, d: number, t: number): number {
  return (
    0.5 *
    (2 * b +
      (c - a) * t +
      (2 * a - 5 * b + 4 * c - d) * t * t +
      (3 * b - a - 3 * c + d) * t * t * t)
  );
}
