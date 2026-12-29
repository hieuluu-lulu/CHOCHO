import { figureAt, type Course } from './bikeCourses.ts';

/**
 * Those of the village who ride along in a race: how far each of them is, and no more. They keep to
 * the course, slow down in its bends and on its hills, do not overtake where there is no room for
 * two, and wait a little for whoever rides against them, or pull themselves together. Where on the
 * road they are, and how they look there, is up to the windows.
 */

/** From here on a number is one of them: chú Bảy, Tí, Na and Bờm. */
export const FIRST_RIDER = 64;
export const RIDER_IDS = ['chu-bay', 'ti', 'na', 'bom'] as const;
export type RiderId = (typeof RIDER_IDS)[number];
export const RIDER_COUNT = RIDER_IDS.length;
export const isVillager = (who: number): boolean => who >= FIRST_RIDER;
export const riderId = (who: number): RiderId | null => RIDER_IDS[who - FIRST_RIDER] ?? null;

/** How somebody rides: their pace at parts of the race, as a share of what is usual. */
interface Temper {
  /** Seconds until they are off, after the flag. */
  readonly wakes: number;
  /** At the start, in the middle, and on the way to the ribbon. */
  readonly pace: readonly [start: number, middle: number, end: number];
  /** Every so many seconds they look back, for so long, and dawdle meanwhile. */
  readonly glance: { readonly every: number; readonly takes: number } | null;
}

const TEMPERS: Readonly<Record<RiderId, Temper>> = {
  // No hurry at all, and yet one never quite gets rid of him: his bell comes nearer again.
  'chu-bay': { wakes: 0.55, pace: [0.9, 1, 1.07], glance: null },
  // Off like mad, and out of breath halfway round.
  ti: { wakes: 0.12, pace: [1.24, 0.92, 1], glance: null },
  na: { wakes: 0.3, pace: [1, 1.01, 1.02], glance: null },
  // The fastest of them, if only he did not have to see all the time who comes behind.
  bom: { wakes: 0.25, pace: [1.05, 1.08, 1.04], glance: { every: 9.5, takes: 1.7 } },
};

/** Meters and seconds. */
export const PACK = {
  /** What is usual on level ground, and how much better or worse they are on the day. */
  pace: 6.5,
  form: 0.045,
  /** What a slope takes from that, or adds, per meter it rises in one; never less, or more. */
  slope: 25,
  slowest: 2.5,
  fastest: 9.8,
  gain: 4.2,
  brake: 7,
  /** What they make of a bend: they brake for it earlier than one would have to. */
  bends: 0.86,
  /** So much of their pace they give up, or find, for every meter ahead of, or behind the others. */
  pull: 1 / 330,
  most: 0.09,
  /** Where there is less room than this they ride one behind the other, so far apart. */
  narrow: 1,
  apart: 2.4,
  /** While they look back. */
  dawdle: 0.72,
  /** Behind the line they roll out, one behind the other. */
  rollOut: 9,
} as const;

/** Whether somebody just now looks back, and how far they have got with it, from 0 to 1. */
export function glanceOf(who: number, clock: number): number | null {
  const id = riderId(who);
  const glance = id && TEMPERS[id].glance;
  if (!glance || clock < glance.every) return null;
  const since = clock % glance.every;
  return since < glance.takes ? since / glance.takes : null;
}

const paceAt = ([start, middle, end]: Temper['pace'], share: number): number => {
  if (share < 0.22) return start;
  if (share < 0.45) return start + ((middle - start) * (share - 0.22)) / 0.23;
  return share < 0.86 ? middle : end;
};

interface Pedaller {
  readonly who: number;
  readonly temper: Temper;
  readonly form: number;
  gone: number;
  speed: number;
  /** When they were over the line; null until then. */
  time: number | null;
  /** How many were there before them. */
  after: number;
}

const STEP = 0.05;

export class BikePack {
  readonly #course: Course;
  readonly #all: Pedaller[] = [];
  #clock = 0;
  #done = 0;

  constructor(course: Course, random: () => number) {
    this.#course = course;
    this.#random = random;
  }

  readonly #random: () => number;

  /** `gone` is less than nothing: where they stand behind the line. */
  add(who: number, gone: number): void {
    const id = riderId(who);
    if (!id) return;
    const form = 1 + (this.#random() * 2 - 1) * PACK.form;
    this.#all.push({
      ...{ who, gone, form, temper: TEMPERS[id] },
      ...{ speed: 0, time: null, after: 0 },
    });
  }

  goneOf(who: number): number {
    return this.#find(who)?.gone ?? 0;
  }

  timeOf(who: number): number | null {
    return this.#find(who)?.time ?? null;
  }

  /** They ride on for so long, with the first of the people so far along; null for nobody. */
  ride(seconds: number, against: number | null): void {
    for (let left = seconds; left > 1e-9; left -= STEP) this.#step(Math.min(left, STEP), against);
  }

  #find(who: number): Pedaller | undefined {
    return this.#all.find((one) => one.who === who);
  }

  #step(dt: number, against: number | null): void {
    this.#clock += dt;
    // From the first to the last, so that whoever follows knows how far on the one ahead is.
    this.#all.sort((one, other) => other.gone - one.gone);
    this.#all.forEach((one, index) => {
      this.#pedal(one, this.#all[index - 1] ?? null, dt, against);
    });
  }

  #pedal(one: Pedaller, ahead: Pedaller | null, dt: number, against: number | null): void {
    const { length } = this.#course;
    const wanted = one.time === null ? this.#paceOf(one, ahead, against) : this.#rolling(one);
    const change = wanted - one.speed;
    one.speed += Math.min(Math.max(change, -PACK.brake * dt), PACK.gain * dt);
    const before = one.gone;
    one.gone += one.speed * dt;
    if (one.time !== null || one.gone < length) return;
    const part = (length - before) / Math.max(one.gone - before, 1e-6);
    one.time = this.#clock - dt + part * dt;
    one.after = this.#done;
    this.#done += 1;
  }

  /** How fast they would like to be. */
  #paceOf(one: Pedaller, ahead: Pedaller | null, against: number | null): number {
    const course = this.#course;
    const { temper, form, gone } = one;
    if (this.#clock < temper.wakes) return 0;
    const at = Math.max(gone, 0);
    const pull = against === null ? 0 : (against - gone) * PACK.pull;
    const heart = 1 + Math.min(Math.max(pull, -PACK.most), PACK.most);
    const looks = glanceOf(one.who, this.#clock) !== null ? PACK.dawdle : 1;
    const level = PACK.pace * paceAt(temper.pace, at / course.length) * form * heart * looks;
    const climbs = level - figureAt(course, 'grades', at) * PACK.slope;
    const pace = Math.min(Math.max(climbs, PACK.slowest), PACK.fastest);
    const bend = figureAt(course, 'limits', at + one.speed * 0.25) * PACK.bends;
    // Nobody pushes past where there is only room for one.
    const tight = figureAt(course, 'rooms', at + 2) < PACK.narrow;
    const gap = ahead ? ahead.gone - gone : Infinity;
    const behind = tight && ahead && gap < PACK.apart ? ahead.speed + (gap - PACK.apart) : Infinity;
    return Math.max(Math.min(pace, bend, behind), 0);
  }

  /** Over the line they let it roll, up to where there is room behind those who came before. */
  #rolling({ gone, after }: Pedaller): number {
    const goal = this.#course.length + PACK.rollOut + (RIDER_COUNT - after) * PACK.apart;
    return Math.max(Math.min((goal - gone) * 0.9, 5), 0);
  }
}

/**
 * The least time that anybody takes from one point of a course to another: at full speed on
 * level ground, and flying down every hill.
 */
export function quickest(course: Course, from: number, to: number): number {
  let time = 0;
  for (let at = Math.max(from, 0); at < to; at += course.step) {
    const slope = figureAt(course, 'grades', at);
    const free = Math.min(Math.max(9 - slope * 28, 2.4), 12.5);
    time += Math.min(course.step, to - at) / free;
  }
  return time;
}
