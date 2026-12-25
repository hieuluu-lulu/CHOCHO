import { MathUtils } from 'three';
import {
  DAY_CONFIG as CONFIG,
  DAY_BEGINS,
  DAY_LENGTH,
  darknessAt,
  partAt,
  type DayPart,
  type Hold,
} from '../../data/day';
import type { SavedClock } from '../save/saveSchema';

const BY_DAY: readonly DayPart[] = ['morning', 'noon', 'afternoon'];

/**
 * What time it is in the village, and which day. It goes on by itself for as long as somebody
 * plays; an evening of the story hurries it on and holds it, and a sleep takes it to the next
 * morning. It outlives the scene and is saved with everything else. Simulation only.
 */
export class DayClock {
  readonly #onTurn: () => void;
  #day = 1;
  #time = 0;
  /** While somebody sleeps: where the day goes to, and how fast. */
  #rush: { readonly until: number; readonly pace: number } | null = null;

  /** `onTurn` is told whenever another part of the day has begun. */
  constructor(onTurn: () => void = () => undefined) {
    this.#onTurn = onTurn;
  }

  /** Which day it is, from 1. */
  get day(): number {
    return this.#day;
  }

  /** Seconds since sunrise. */
  get time(): number {
    return this.#time;
  }

  get part(): DayPart {
    return partAt(this.#time);
  }

  /** Whether the sun is up, and nobody thinks of supper yet. */
  get isDay(): boolean {
    return BY_DAY.includes(this.part);
  }

  /** Whether it is the time at which everybody is in bed. */
  get isNight(): boolean {
    return this.part === 'night';
  }

  /** How dark it is: 0 by day, 1 in the golden hour, 2 at night. */
  get dusk(): number {
    return Math.round(darknessAt(this.#time) * CONFIG.steps) / CONFIG.steps;
  }

  /** Whether the hours fly by, over somebody who sleeps. */
  get rushing(): boolean {
    return this.#rush !== null;
  }

  /** One step of play; `hold` is how dark the story wants it, 0 if it does not care. */
  step(dt: number, hold: Hold = 0): void {
    const rush = this.#rush;
    if (rush) {
      const time = this.#time + rush.pace * dt;
      const there = time >= rush.until;
      if (there) this.#rush = null;
      // To the very hour: a day that fell short of its end by a hair would never be over.
      this.#goTo(there ? rush.until : time);
    } else if (hold === 0) this.#pass(dt);
    else this.#wait(dt, hold);
  }

  /** The hours until the next morning, or until this evening, go by in so many seconds. */
  rushTo(part: 'morning' | 'evening', seconds: number): void {
    const until = part === 'morning' ? DAY_LENGTH : CONFIG.napEnd;
    const left = until - this.#time;
    if (left > 0) this.#rush = { until, pace: left / seconds };
  }

  /** One step while another window keeps the time, and says that it is `told` there. */
  follow(dt: number, told: number): void {
    this.#rush = null;
    const half = DAY_LENGTH / 2;
    // The short way round: over there a new day may have begun.
    const apart = MathUtils.euclideanModulo(told - this.#time + half, DAY_LENGTH) - half;
    if (Math.abs(apart) <= CONFIG.drift) this.#pass(dt);
    else if (apart > 0) this.#pass(apart);
    else this.#set(this.#day, told);
  }

  /** Whoever slept is up: the hours go by as they always do. */
  halt(): void {
    this.#rush = null;
  }

  restore({ day, time }: SavedClock): void {
    this.#rush = null;
    [this.#day, this.#time] = [day, time];
  }

  save(): SavedClock {
    return { day: this.#day, time: Math.floor(this.#time) };
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['day.count'] = this.#day;
    info['day.time'] = this.#time;
    info['day.part'] = this.part;
    info['day.dusk'] = this.dusk;
  }

  /** On to the hour that the story wants, and no further; later than that will do as well. */
  #wait(dt: number, hold: 1 | 2): void {
    const until = CONFIG.held[hold];
    const last = DAY_BEGINS.dawn - CONFIG.beforeDawn;
    const passed = dt * CONFIG.hurry;
    if (this.#time < until) {
      // By day one hour looks like the other: nobody has to wait for them.
      const from = Math.max(this.#time, CONFIG.sunset);
      this.#set(this.#day, Math.min(from + passed, until));
    } else if (this.#time > last) {
      // Not morning already: the last of the night comes back.
      this.#set(this.#day, Math.max(this.#time - passed, last));
    }
  }

  #pass(seconds: number): void {
    this.#goTo(this.#time + seconds);
  }

  #goTo(time: number): void {
    const over = time >= DAY_LENGTH;
    this.#set(this.#day + (over ? 1 : 0), over ? time - DAY_LENGTH : time);
  }

  #set(day: number, time: number): void {
    const before = this.part;
    [this.#day, this.#time] = [day, time];
    if (this.part !== before) this.#onTurn();
  }
}
