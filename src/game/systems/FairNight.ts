import { FAIR_HOURS, FAIR_WALK, isFairDay } from '../../data/fair';
import { DAY_BEGINS } from '../../data/day';
import type { SavedClock } from '../save/saveSchema';

type Hours = readonly [from: number, to: number];

/** So long before the evening begins whoever wants to see a fair is there. */
const AHEAD = 2;

const during = ([from, to]: Hours, time: number): boolean => time >= from && time < to;

/**
 * When the next fair begins for whoever wants to see one right away: this evening, also if it has
 * begun already, or else tomorrow. It is never earlier than it is now.
 */
export function nextFair({ day, time }: SavedClock): SavedClock {
  const lit = DAY_BEGINS.evening - AHEAD;
  if (time >= FAIR_HOURS.leaves[0]) return { day: day + 1, time: lit };
  return { day, time: Math.max(time, lit) };
}

/** If the story has hurried the day on, the fair makes up for it by going so much faster than that. */
const CATCHES_UP = 2;

/** What time it is, and what would keep a fair from being held. */
export interface FairSky {
  readonly day: number;
  /** Seconds since sunrise. */
  readonly time: number;
  /** Something of the story, or of Tết, has this evening for itself. */
  readonly engaged: boolean;
  /** Whether there is one tonight in the window that keeps the day for all; null if that is this one. */
  readonly told: boolean | null;
  /** The story has hold of the day just now: it hurries on, or stands still. */
  readonly held?: boolean;
  /** What this evening is for is the player's alone: the others have their fair all the same. */
  readonly apart?: boolean;
}

/**
 * Whether there is a fair tonight, and how far it has got. It is settled in the afternoon, and
 * holds until the morning; among friends the window that keeps the day settles it for everybody.
 *
 * It takes as long as it takes. If the story stops the day, or hurries it on, while people are out
 * for a fair already, that goes on by a clock of its own, and nobody of the story waits for it.
 */
export class FairNight {
  #time = 0;
  /** What time it was by the day itself. */
  #hour = 0;
  #day = 0;
  #tonight = false;
  #common = false;
  /** Whether that has been looked at today, by an hour at which it is settled. */
  #settled = false;
  /** What the others said of tonight when they were last heard of; null if they never were. */
  #promised: boolean | null = null;
  /** On this day somebody wants one, whatever day it is. */
  #wanted: number | null = null;
  /** The hour of the fair itself, once the story has had hold of the day; null while they agree. */
  #own: number | null = null;

  /** One step of play, `dt` seconds after the one before. */
  step({ day, time, engaged, told, held = false, apart = false }: FairSky, dt = 0): void {
    if (day !== this.#day) {
      this.#day = day;
      [this.#settled, this.#promised, this.#own] = [false, null, null];
    }
    const due = this.#promised ?? (this.#wanted === day || isFairDay(day));
    if (told !== null) [this.#tonight, this.#promised] = [told, told];
    // Whoever comes back in the middle of the evening finds it as it would have been.
    else if (time < FAIR_HOURS.settled || !this.#settled) this.#tonight = !engaged && due;
    this.#common = told ?? (apart ? due : this.#tonight);
    this.#settled = time >= FAIR_HOURS.settled;
    this.#time = this.#hourOf(time, held, dt);
  }

  /** There is one on that day, also if it is not a day for it. */
  want(day: number): void {
    this.#wanted = day;
    this.#settled = false;
  }

  /** Whether there is a fair in the evening of this day; also said by day, for whoever looks forward. */
  get tonight(): boolean {
    return this.#tonight;
  }

  /** The same for everybody else in the room, if it is this window that keeps the day for them. */
  get common(): boolean {
    return this.#common;
  }

  /** People are about for it: from the first who leaves a house until the last is back in one. */
  get out(): boolean {
    return this.#tonight && this.#time >= FAIR_HOURS.comes[0] && this.#time < FAIR_HOURS.over;
  }

  /** It goes on: nobody thinks of going home yet. */
  get on(): boolean {
    return this.#tonight && this.#time >= FAIR_HOURS.comes[0] && this.#time < FAIR_HOURS.leaves[0];
  }

  /**
   * Nobody in the village goes to bed yet. When it is over it dawns, and for the moment until then
   * nobody lies down either; only if the day has stood still is there a night left to sleep.
   */
  get staysUp(): boolean {
    return this.#tonight && (this.#time < FAIR_HOURS.over || this.#own === null);
  }

  /** It is as late as when everybody sleeps on other days: whoever is up is here for the fair. */
  get late(): boolean {
    return this.#tonight && this.#time >= DAY_BEGINS.night;
  }

  /** The stalls are open, and the mat with what a lantern is made of. */
  get open(): boolean {
    return this.#tonight && during(FAIR_HOURS.open, this.#time);
  }

  /** Bài chòi is played. */
  get plays(): boolean {
    return this.#tonight && during(FAIR_HOURS.choi, this.#time);
  }

  /** Seconds since the procession has set off; null while there is none. */
  get parade(): number | null {
    const [from, to] = FAIR_HOURS.parade;
    return this.#tonight && this.#time >= from && this.#time < to ? this.#time - from : null;
  }

  /** What time it is for the fair, in seconds since sunrise. */
  get time(): number {
    return this.#time;
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['fair.tonight'] = this.#tonight;
    info['fair.on'] = this.on;
    info['fair.time'] = this.#time;
  }

  #hourOf(time: number, held: boolean, dt: number): number {
    // Somebody has slept, or has come to others, for whom it is later.
    const leapt = Math.abs(time - this.#hour) > FAIR_WALK.leap;
    this.#hour = time;
    if (time < FAIR_HOURS.comes[0] || leapt) this.#own = null;
    else if (held && this.out) this.#own = (this.#own ?? this.#time) + dt;
    else if (this.#own !== null) {
      const behind = this.#own < time;
      this.#own += behind ? dt * CATCHES_UP : dt;
      // It is as late as the day again: from here on they go together.
      if (behind === this.#own >= time) this.#own = null;
    }
    return this.#own ?? time;
  }
}
