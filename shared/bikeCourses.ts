/**
 * The courses for đua xe đạp, as lines on the roads of the village. The referee measures along
 * them how far everybody is, and every window rides on them: so both know them from here, and
 * nothing in here knows how a road looks. North is -Z, and heights are those of the roads.
 */

/** The first one is what a race is about unless somebody chooses another. */
export const COURSE_IDS = ['fields', 'village', 'hall'] as const;
export type CourseId = (typeof COURSE_IDS)[number];

/** One corner of a course: it runs round it in a curve. Without a height it is on level ground. */
type Corner = readonly [x: number, z: number, y?: number];

/** A point of a course, and which way it runs there; a yaw of 0 looks along negative Z. */
export interface CoursePoint {
  x: number;
  z: number;
  yaw: number;
}

export interface Course {
  readonly id: CourseId;
  readonly laps: number;
  /** Meters of one lap, and of the whole race. */
  readonly lap: number;
  readonly length: number;
  /** Where the gates of a lap stand; the last one is the line itself. */
  readonly gates: readonly number[];
  /** Points this far apart, from the line round to the line again. */
  readonly step: number;
  readonly xs: readonly number[];
  readonly zs: readonly number[];
  /** Height gained per meter, and how fast one gets round there at most, in meters per second. */
  readonly grades: readonly number[];
  readonly limits: readonly number[];
  /** How far beside the line one can ride there. */
  readonly rooms: readonly number[];
}

/** Everybody starts here, towards the west: the line across the dike road, near the gate. */
export const START_LINE = { x: -14, z: 6 } as const;
/** Half of what can be ridden on, on the road, on a path through the fields and on a bridge. */
const ROOM = { road: 1.6, track: 1.25, path: 0.8, bridge: 0.45 } as const;

interface Plan {
  readonly laps: number;
  readonly corners: readonly Corner[];
  /** Beside which of its corners a gate stands. */
  readonly gates: readonly number[];
  /** From which corner on how much room there is. */
  readonly rooms: readonly (readonly [corner: number, room: number])[];
}

const { x: LINE_X, z: LINE_Z } = START_LINE;

/** Out over the dyke and past the kiln, and over the bridge to where the buffaloes graze. */
const TO_THE_PASTURE: readonly Corner[] = [
  [LINE_X, LINE_Z],
  [-23, 6.2],
  [-31, 5],
  [-33, 1.4],
  [-33, -6, 0.25],
  [-31.6, -20, 0.25],
  [-34.4, -34, 0.25],
  [-36.4, -48, 0.25],
  [-45, -58, 0.25],
  [-56.5, -63, 0.35],
  [-66.5, -70.5, 1.9],
  [-70.5, -83, 3.1],
  [-70, -99, 3.1],
  [-71.8, -116, 3.1],
  [-70.4, -133, 3.3],
  [-65, -147, 3.2],
  [-54, -155.6, 1.5],
  [-42, -156.6, 0.25],
  [-31, -151.6, 0.25],
  [-19, -148.4, 0.25],
  [-7, -151.4, 0.25],
  [6, -150.4, 0.25],
  [20, -142.6, 0.25],
  [34, -137, 0.25],
  [46, -134.4, 0.3],
  [54.4, -134, 0.96],
  [61.6, -134, 0.96],
  [71, -133, 0.3],
  [84, -129, 0.25],
];

const PLANS: Readonly<Record<CourseId, Plan>> = {
  // Round the communal house, for a short one: out by the path in the west, home from the gate.
  hall: {
    laps: 2,
    corners: [
      [LINE_X, LINE_Z],
      [-30, 6],
      [-46, 5.6],
      [-53.4, 6.2],
      [-55.9, 9],
      [-56, 14.8],
      [-55.7, 27.4],
      [-48.4, 33.8],
      [-36, 35.3],
      [-24, 36],
      [-10, 35.6],
      [-1.8, 35.2],
      [1.1, 32.4],
      [1, 24],
      [1.4, 14.8],
      [1.3, 9.4],
      [-1.4, 6.4],
      [-7, 6],
      [LINE_X, LINE_Z],
    ],
    gates: [2, 5, 8, 10, 13],
    rooms: [
      [0, ROOM.road],
      [4, ROOM.path],
      [16, ROOM.road],
    ],
  },
  // Round the fields: the dyke, the kiln and the bridge, home behind the market.
  fields: {
    laps: 1,
    corners: [
      ...TO_THE_PASTURE,
      [95, -119.4, 0.25],
      [100, -106, 0.25],
      [102, -92, 0.25],
      [103, -78, 0.25],
      [101.6, -62, 0.25],
      [98.4, -48, 0.25],
      [97.4, -34, 0.25],
      [99.4, -18, 0.25],
      [101.4, -6, 0.25],
      [101.3, 1.2],
      [97.6, 5.6],
      [84, 6],
      [62, 6],
      [40, 6],
      [16, 6],
      [LINE_X, LINE_Z],
    ],
    gates: [3, 8, 13, 17, 21, 25, 30, 34, 38, 41],
    rooms: [
      [0, ROOM.road],
      [2, ROOM.track],
      [25, ROOM.bridge],
      [26, ROOM.track],
      [38, ROOM.road],
    ],
  },
  // Round the whole village: both bridges, over the tea hill, round the lake and home from the sea.
  village: {
    laps: 1,
    corners: [
      ...TO_THE_PASTURE,
      [92, -122.4, 0.25],
      [101.4, -121.2, 0.25],
      [111.2, -121.6, 0.86],
      [117.6, -121.6, 0.86],
      [126, -122.6, 0.25],
      [137, -129.6, 0.7],
      [148, -140, 2.1],
      [163, -147, 3.9],
      [180, -147.5, 5.4],
      [196, -141, 7.1],
      [205, -127, 8.8],
      [202, -113, 10.2],
      [190, -106.5, 11.1],
      [178, -106.5, 11.1],
      [167.5, -101, 9.6],
      [162, -90, 6.6],
      [161, -78, 3.6],
      [160, -71.5, 2.1],
      [162.6, -64.4, 0.6],
      [169.5, -61.7, 0.25],
      [187, -62.6, 0.25],
      [203, -66.6, 0.25],
      [219.6, -69, 0.25],
      [233, -61, 0.25],
      [239, -44, 0.25],
      [239.4, -24, 0.25],
      [238, -7, 0.25],
      [237, 0.4],
      [232, 5.3],
      [220, 6],
      [198, 6],
      [176, 6],
      [154, 6],
      [132, 6],
      [110, 6],
      [88, 6],
      [64, 6],
      [40, 6],
      [16, 6],
      [LINE_X, LINE_Z],
    ],
    gates: [3, 8, 13, 17, 21, 25, 31, 36, 41, 46, 50, 53, 57, 60, 63, 66],
    rooms: [
      [0, ROOM.road],
      [2, ROOM.track],
      [25, ROOM.bridge],
      [26, ROOM.track],
      [31, ROOM.bridge],
      [32, ROOM.track],
      [57, ROOM.road],
    ],
  },
};

/** The points of a course stand about this far apart. */
const SPACING = 1;
/** How quickly a bicycle turns at speed, in radians per second, and how early one brakes. */
const TURN = 2.1;
const BRAKING = 5;
const FASTEST = 14;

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

type Line = readonly { readonly x: number; readonly z: number; readonly y: number; at: number }[];

/** The curve through the corners, closely spaced, and at which point of it every corner is. */
function trace(corners: readonly Corner[]): { line: Line; corner: readonly number[] } {
  const line: { x: number; z: number; y: number; at: number }[] = [];
  const corner: number[] = [];
  // The first and the last corner are the same: before the one comes the last but one.
  const around = (index: number): Corner => {
    const count = corners.length - 1;
    return corners[((index % count) + count) % count] ?? [0, 0];
  };
  for (let index = 0; index + 1 < corners.length; index += 1) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((by) => around(index + by)) as [
      Corner,
      Corner,
      Corner,
      Corner,
    ];
    corner.push(line.length);
    const steps = Math.max(Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) * 4), 1);
    for (let step = 0; step < steps; step += 1) {
      const t = step / steps;
      const [low, high] = [Math.min(b[2] ?? 0, c[2] ?? 0), Math.max(b[2] ?? 0, c[2] ?? 0)];
      const y = curve(a[2] ?? 0, b[2] ?? 0, c[2] ?? 0, d[2] ?? 0, t);
      line.push({
        x: curve(a[0], b[0], c[0], d[0], t),
        z: curve(a[1], b[1], c[1], d[1], t),
        y: Math.min(Math.max(y, low), high),
        at: 0,
      });
    }
  }
  const [x, z, y] = around(0);
  corner.push(line.length);
  line.push({ x, z, y: y ?? 0, at: 0 });
  for (let index = 1; index < line.length; index += 1) {
    const [from, to] = [line[index - 1], line[index]];
    if (from && to) to.at = from.at + Math.hypot(to.x - from.x, to.z - from.z);
  }
  return { line, corner };
}

/** The same line again, in points that are all equally far apart. */
function even(line: Line, step: number, count: number, of: 'x' | 'z' | 'y'): number[] {
  let index = 0;
  return Array.from({ length: count + 1 }, (_, point) => {
    const at = point * step;
    while (index + 2 < line.length && (line[index + 1]?.at ?? 0) < at) index += 1;
    const [from, to] = [line[index], line[index + 1]];
    if (!from || !to) return 0;
    const t = Math.min(Math.max((at - from.at) / Math.max(to.at - from.at, 1e-6), 0), 1);
    return from[of] + (to[of] - from[of]) * t;
  });
}

function lay(id: CourseId): Course {
  const { laps, corners, gates, rooms } = PLANS[id];
  const { line, corner } = trace(corners);
  const lap = line.at(-1)?.at ?? 0;
  const count = Math.round(lap / SPACING);
  const step = lap / count;
  const [xs, zs, ys] = [
    even(line, step, count, 'x'),
    even(line, step, count, 'z'),
    even(line, step, count, 'y'),
  ];
  const at = (list: readonly number[], index: number): number =>
    list[((index % count) + count) % count] ?? 0;
  const heading = (index: number): number =>
    Math.atan2(at(xs, index + 1) - at(xs, index - 1), at(zs, index + 1) - at(zs, index - 1));
  const limits = xs.map((_, index) => {
    const bend = heading(index + 1) - heading(index - 1);
    const turned = Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend))) / (2 * step);
    return Math.min(TURN / Math.max(turned, 1e-3), FASTEST);
  });
  // Whoever is to be slow in a bend brakes before it; twice round, as a lap ends where it began.
  for (let index = 2 * count - 1; index >= 0; index -= 1) {
    const next = at(limits, index + 1);
    const here = Math.min(at(limits, index), Math.sqrt(next * next + 2 * BRAKING * step));
    limits[index % count] = here;
    if (index % count === 0) limits[count] = here;
  }
  const distance = (index: number): number => line[corner[index] ?? 0]?.at ?? 0;
  const roomAt = (along: number): number =>
    rooms.reduce((room, [from, wide]) => (distance(from) <= along + 1e-6 ? wide : room), 1);
  return {
    ...{ id, laps, lap, length: lap * laps, step, xs, zs, limits },
    gates: [...gates.map(distance), lap],
    grades: ys.map((_, index) => (at(ys, index + 1) - at(ys, index - 1)) / (2 * step)),
    rooms: xs.map((_, index) => roomAt(index * step)),
  };
}

const LAID = new Map<CourseId, Course>();

export function courseOf(id: CourseId): Course {
  const known = LAID.get(id);
  if (known) return known;
  const course = lay(id);
  LAID.set(id, course);
  return course;
}

/** All gates of a race, the lines of its laps among them. */
export const gatesOf = ({ gates, laps }: Course): number => gates.length * laps;

/** How far the gate with this number is from the start, from 0. */
export function gateAt({ gates, lap }: Course, gate: number): number {
  return Math.floor(gate / gates.length) * lap + (gates[gate % gates.length] ?? 0);
}

const LOCAL = { index: 0, part: 0 };
/** The point of a lap before `gone`, and how far on from there it is; for one use at a time. */
function locate({ lap, step, xs }: Course, gone: number): typeof LOCAL {
  const along = (((gone % lap) + lap) % lap) / step;
  LOCAL.index = Math.min(Math.floor(along), xs.length - 2);
  LOCAL.part = along - LOCAL.index;
  return LOCAL;
}

/** One of the figures of a course at a distance from the start. */
export function figureAt(
  course: Course,
  figure: 'grades' | 'limits' | 'rooms',
  gone: number,
): number {
  const { index, part } = locate(course, gone);
  const list = course[figure];
  const from = list[index] ?? 0;
  return from + ((list[index + 1] ?? from) - from) * part;
}

/** Where one is after so many meters, so far to the right of the line. Written into `out`. */
export function pointOn(
  course: Course,
  gone: number,
  aside: number,
  out: CoursePoint,
): CoursePoint {
  const { index, part } = locate(course, gone);
  const { xs, zs } = course;
  const [fromX, fromZ] = [xs[index] ?? 0, zs[index] ?? 0];
  const [toX, toZ] = [xs[index + 1] ?? fromX, zs[index + 1] ?? fromZ];
  // Turned from one point to the next as well, so that nobody jerks round a bend.
  const last = xs.length - 2;
  const before = index === 0 ? last : index - 1;
  const after = index === last ? 0 : index + 1;
  const dx1 = toX - (xs[before] ?? 0);
  const dz1 = toZ - (zs[before] ?? 0);
  const dx2 = (xs[after + 1] ?? 0) - fromX;
  const dz2 = (zs[after + 1] ?? 0) - fromZ;
  const alongX = dx1 + (dx2 - dx1) * part;
  const alongZ = dz1 + (dz2 - dz1) * part;
  const length = Math.max(Math.hypot(alongX, alongZ), 1e-6);
  out.x = fromX + (toX - fromX) * part - (alongZ / length) * aside;
  out.z = fromZ + (toZ - fromZ) * part + (alongX / length) * aside;
  out.yaw = Math.atan2(-alongX, -alongZ);
  return out;
}

/** What `follow` has found: how far along somebody is, and how far off the line, to the right. */
export interface Following {
  gone: number;
  aside: number;
}

/** How far somebody at a spot is along the course, looked for from `from` to `to` meters only. */
export function follow(
  course: Course,
  x: number,
  z: number,
  from: number,
  to: number,
  out: Following,
): Following {
  const { step, xs, zs } = course;
  let least = Infinity;
  const first = Math.floor(from / step);
  const last = Math.ceil(to / step);
  const count = xs.length - 1;
  for (let at = first; at < last; at += 1) {
    const index = ((at % count) + count) % count;
    const [fromX, fromZ] = [xs[index] ?? 0, zs[index] ?? 0];
    const [dx, dz] = [(xs[index + 1] ?? 0) - fromX, (zs[index + 1] ?? 0) - fromZ];
    const square = Math.max(dx * dx + dz * dz, 1e-9);
    const part = Math.min(Math.max(((x - fromX) * dx + (z - fromZ) * dz) / square, 0), 1);
    const [offX, offZ] = [x - fromX - dx * part, z - fromZ - dz * part];
    const away = offX * offX + offZ * offZ;
    if (away >= least) continue;
    least = away;
    out.gone = Math.min(Math.max((at + part) * step, from), to);
    out.aside = Math.sqrt(away) * Math.sign(offZ * dx - offX * dz);
  }
  return out;
}
