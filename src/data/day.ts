import { DAY_LENGTH } from '../../shared/village';

/** The village's day. Times are in seconds of play, counted from sunrise. */

/** A new day begins after so long. */
export { DAY_LENGTH };

export const DAY_PARTS = ['morning', 'noon', 'afternoon', 'evening', 'night', 'dawn'] as const;
export type DayPart = (typeof DAY_PARTS)[number];

/** When each part of the day begins. */
export const DAY_BEGINS: Readonly<Record<DayPart, number>> = {
  morning: 0,
  noon: 240,
  afternoon: 360,
  evening: 585,
  night: 765,
  dawn: 1020,
};

/**
 * How dark it is at a time, in a straight line from each point to the next: 0 by day, 1 in the
 * golden hour, 2 at night, as `game/world/daytime.ts` has it.
 */
export const DARKNESS: readonly (readonly [time: number, dusk: number])[] = [
  [0, 0],
  [540, 0],
  [630, 1],
  [690, 1],
  [780, 2],
  [DAY_BEGINS.dawn, 2],
  [1050, 1],
  [DAY_LENGTH, 0],
];

/**
 * What of the day is told to whoever plays: the sun comes up; it goes down, and later, once the
 * list hangs at the crossroads, the loudspeaker calls to dinner then; and it is dark. At Tết there
 * are fireworks as soon as it is. On the evening of a fair the loudspeaker calls everybody to that.
 */
export type DayTurn = 'morning' | 'dusk' | 'dinner' | 'night' | 'fireworks' | 'fair';

/** How dark an evening of the story wants it: not at all, golden, or night. */
export type Hold = 0 | 1 | 2;

export const DAY_CONFIG = {
  /** The light begins to go here: before it one hour looks like the other. */
  sunset: 540,
  /** On an evening of the story the day stands still at these times, for each darkness. */
  held: { 1: 660, 2: 790 },
  /** And no later than this before dawn: other windows may be ahead by a little (`drift`). */
  beforeDawn: 5,
  /** And hurries there so many times as fast as it goes by itself. */
  hurry: 11.25,
  /** Whoever naps wakes up at this time. */
  napEnd: 600,
  /** Two windows that show the same day are no further apart than this. */
  drift: 1.5,
  /** The light changes in so many steps from one darkness to the next. */
  steps: 200,
} as const;

/** A time as others are told of it: the day goes round once, and has no end to jump back from. */
export function angleOf(time: number): number {
  return (time / DAY_LENGTH) * Math.PI * 2 - Math.PI;
}

/** The time that was told as an angle. */
export function timeAt(angle: number): number {
  const share = angle / (Math.PI * 2) + 0.5;
  return (share - Math.floor(share)) * DAY_LENGTH;
}

/** The part of the day in which a time lies. */
export function partAt(time: number): DayPart {
  let part: DayPart = 'morning';
  for (const each of DAY_PARTS) if (time >= DAY_BEGINS[each]) part = each;
  return part;
}

/** How dark it is at a time, from 0 to 2. */
export function darknessAt(time: number): number {
  let [from, dusk] = [0, 0];
  for (const [until, next] of DARKNESS) {
    if (time <= until && until > from)
      return dusk + ((next - dusk) * (time - from)) / (until - from);
    [from, dusk] = [until, next];
  }
  return dusk;
}
