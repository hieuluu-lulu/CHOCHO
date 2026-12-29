import { placesOf, type Flow, type FlowNode } from '../flows/flow';
import { orderOf } from '../flows/ranks';
import type { Marker, Point } from './marker';
import { markerOf } from './markers';
import { onMap } from './view';

/** A step of a flow that has a place in the country; one with several places is several stops. */
export interface Stop {
  /** Counted from 1, in the order of the flow. */
  readonly number: number;
  readonly node: FlowNode;
  readonly marker: Marker;
}

export interface Route {
  readonly stops: readonly Stop[];
  /** Which stop leads to which; what lies nowhere in between is left out. */
  readonly legs: readonly (readonly [from: Stop, to: Stop])[];
}

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

/** From one to each of several; but from several each only to what is nearest to it. */
function legsBetween(from: readonly Stop[], to: readonly Stop[]): readonly [Stop, Stop][] {
  const [only] = from;
  if (only && from.length === 1) return to.map((stop) => [only, stop]);
  return from.flatMap((stop): [Stop, Stop][] => {
    const [nearest] = [...to].sort(
      (a, b) => apart(a.marker, stop.marker) - apart(b.marker, stop.marker),
    );
    return nearest ? [[stop, nearest]] : [];
  });
}

/** The steps of a flow that lie somewhere, and the ways between them. */
export function routeOf(flow: Flow): Route {
  const stopsAt = new Map<string, readonly Stop[]>();
  for (const node of orderOf(flow)) {
    const markers = placesOf(node).flatMap((id) => markerOf(id) ?? []);
    if (markers.length === 0) continue;
    const number = stopsAt.size + 1;
    stopsAt.set(
      node.id,
      markers.map((marker) => ({ number, node, marker })),
    );
  }
  /** The next steps with a place that one gets to from a step. */
  const next = (id: string, passed: ReadonlySet<string>): readonly string[] =>
    flow.edges
      .filter(({ from, to }) => from === id && !passed.has(to))
      .flatMap(({ to }) => (stopsAt.has(to) ? [to] : next(to, new Set([...passed, to]))));
  const legs = [...stopsAt].flatMap(([id, from]) =>
    [...new Set(next(id, new Set([id])))].flatMap((to) => legsBetween(from, stopsAt.get(to) ?? [])),
  );
  return { stops: [...stopsAt.values()].flat(), legs };
}

/** Some numbers as one says them: 1, 2, 3 and 5 are "1–3, 5". */
export function spoken(numbers: readonly number[]): string {
  const runs: [number, number][] = [];
  for (const number of [...new Set(numbers)].sort((a, b) => a - b)) {
    const last = runs.at(-1);
    if (last && number <= last[1] + 1) last[1] = number;
    else runs.push([number, number]);
  }
  return runs
    .map(([from, to]) => {
      if (from === to) return String(from);
      return `${String(from)}${to === from + 1 ? ', ' : '–'}${String(to)}`;
    })
    .join(', ');
}

/** Stops so close to each other that they share one sign. */
export interface Halt extends Point {
  readonly stops: readonly Stop[];
}

const APART = 36;

export function haltsOf({ stops }: Route, scale: number): readonly Halt[] {
  const halts: { x: number; z: number; stops: Stop[] }[] = [];
  for (const stop of stops) {
    const here = onMap(stop.marker, scale);
    const near = halts.find((halt) => {
      const there = onMap(halt, scale);
      return Math.hypot(there.x - here.x, there.y - here.y) < APART;
    });
    if (near) near.stops.push(stop);
    else halts.push({ x: stop.marker.x, z: stop.marker.z, stops: [stop] });
  }
  return halts;
}

/** The ways between halts, each once however many legs it stands for. */
export function waysBetween(halts: readonly Halt[], { legs }: Route): readonly [Halt, Halt][] {
  const at = (stop: Stop): Halt | undefined => halts.find(({ stops }) => stops.includes(stop));
  const ways = new Map<string, [Halt, Halt]>();
  for (const [from, to] of legs) {
    const [start, end] = [at(from), at(to)];
    if (!start || !end || start === end) continue;
    ways.set(`${String(halts.indexOf(start))}-${String(halts.indexOf(end))}`, [start, end]);
  }
  return [...ways.values()];
}

/** A line that bends a little to its right, so that the way back does not lie on it. */
export function bowed(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const length = Math.hypot(dx, dy) || 1;
  const bow = Math.min(length * 0.14, 60);
  const [ax, ay] = [dx / length, dy / length];
  const middle = { x: (from.x + to.x) / 2 - ay * bow, y: (from.y + to.y) / 2 + ax * bow };
  // It ends at the rim of the sign, where one still sees the point of the arrow.
  const [tx, ty] = [to.x - middle.x, to.y - middle.y];
  const last = Math.hypot(tx, ty) || 1;
  const rim = Math.min(17, last / 2);
  const end = { x: to.x - (tx / last) * rim, y: to.y - (ty / last) * rim };
  const digits = ({ x, y }: { x: number; y: number }): string => `${x.toFixed(1)} ${y.toFixed(1)}`;
  return `M${digits(from)}Q${digits(middle)} ${digits(end)}`;
}
