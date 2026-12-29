import type { DAY_LENGTH } from './day';

/** What goes on at the village school. It is the holidays: this is the summer class. */
export type SchoolPart =
  /** Nobody is there. */
  | 'closed'
  /** They come in one by one, and play until the drum. */
  | 'gather'
  | 'lesson'
  | 'recess'
  /** School is over: they play on in the yard, and go home one after the other. */
  | 'out';

interface SchoolBell {
  /** In seconds since sunrise, see `day.ts`. */
  readonly at: number;
  readonly part: SchoolPart;
}

/** The timetable. The drum is beaten whenever a lesson begins or ends. */
export const SCHOOL_BELLS: readonly SchoolBell[] = [
  { at: 30, part: 'lesson' },
  { at: 135, part: 'recess' },
  { at: 200, part: 'lesson' },
  { at: 300, part: 'recess' },
  { at: 370, part: 'lesson' },
  { at: 465, part: 'out' },
  { at: 640, part: 'closed' },
  { at: 1036, part: 'gather' },
];

/** A part of the school day: which one it is, counted from sunrise, and how far it has got. */
export interface SchoolTime {
  readonly part: SchoolPart;
  /** Its place in the timetable. */
  readonly bell: number;
  readonly since: number;
  /** Seconds until the next one. */
  readonly left: number;
}

export function schoolTime(time: number, day: typeof DAY_LENGTH): SchoolTime {
  let bell = SCHOOL_BELLS.length - 1;
  SCHOOL_BELLS.forEach(({ at }, index) => {
    if (time >= at) bell = index;
  });
  const { part, at } = SCHOOL_BELLS[bell] ?? { part: 'closed', at: 0 };
  const next = SCHOOL_BELLS[(bell + 1) % SCHOOL_BELLS.length]?.at ?? 0;
  const wrap = (seconds: number): number => ((seconds % day) + day) % day;
  return { part, bell, since: wrap(time - at), left: wrap(next - time) };
}

/** Lengths in meters, times in seconds, speeds in meters per second. */
export const SCHOOL = {
  /** Which faces the pupils have. */
  pupils: [
    ...[2101, 2102, 2104, 2105, 2107, 2108, 2110, 2111],
    ...[2113, 2114, 2116, 2117, 2119, 2120, 2122, 2125],
  ],
  teacher: 2203,
  keeper: 2311,
  /** So many have gymnastics in the yard while the others have a lesson, from so late in it on. */
  drill: { count: 5, after: 16, before: 6 },
  /** Children run, and nobody is as quick as the next; whoever teaches walks. `storm` is what the
   * rain adds to that. */
  pace: { least: 2.3, spread: 0.7, walk: 1.35, old: 1.05, storm: 0.9 },
  /** When the last of them set off for home, from the first to the last. */
  homeward: { from: 548, to: 624, teacher: 634, keeper: 640 },
  /** At Tết there is no school: then every hour is like this one. */
  holiday: 700,
  /** The children come at the end of the night, and whoever has the key before them. */
  arrive: { from: 1040, to: 1066, keeper: 1030 },
  /** The class stands up for whoever comes in, for so long; and only once in so many seconds. */
  greet: { lasts: 3.8, again: 25 },
  /** At the drum they jump for joy, for so long, before they run out. */
  joy: 1.3,
  /** Nine strokes at the wrong time: out they run, and are called back after so long. */
  prank: { out: 24 },
  /** Waved at from this close they wave back, for so long. */
  hail: { reach: 9, lasts: 1.7, delay: 0.5 },
  /** So often in a second the class claps its hands. */
  claps: 3.2,
  /** Three strokes, so far apart; and he sets off for the drum so many seconds ahead. */
  drum: { strokes: 3, every: 0.8, ahead: 7, reach: 1.7 },
} as const;

/** What the class does over and over in a lesson, and for how long. */
export const LESSON_STAGES = [
  ['write', 8],
  ['read', 8],
  ['ask', 4],
  ['answer', 4.5],
  ['clap', 2],
] as const;
export type LessonStage = (typeof LESSON_STAGES)[number][0];
