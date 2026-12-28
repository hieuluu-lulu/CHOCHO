import type { Stand } from '../pastimes/group/Stand';
import type { Walker } from '../pastimes/group/Walker';
import type { SchoolPlan } from './SchoolPlan';

/** Whoever plays: `hop` in the line, or over the squares. */
export type HopMood = 'hop';

/** The squares in the order in which they are hopped over: up, round on the last one, and back. */
const ROWS = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 0] as const;
const TURN = 6;
/** Two squares lie side by side here: one foot in each. */
const PAIRS: readonly number[] = [3, 5];
const HOP = 0.46;
/** Of a hop so much is spent on the ground. */
const LAND = 0.24;
const NEXT = 0.7;
const PACE = 1.5;

/**
 * Nhảy lò cò: one hops over the squares and back again, on one foot, and on both where there are
 * two; then they go to the end of the line, and the next one starts.
 */
export class Hopscotch<Mood extends string> {
  readonly #place: SchoolPlan['games']['hopscotch'];
  readonly #play: Mood;
  /** Seconds since whoever is first in the line has started; less than 0 before that. */
  #at = -NEXT;
  /** The line, as numbers of whoever plays; the first of them hops. */
  #line: readonly number[] = [];

  constructor(place: SchoolPlan['games']['hopscotch'], play: Mood) {
    this.#place = place;
    this.#play = play;
  }

  /** Who is on the squares; null between two of them. */
  get hopper(): number | null {
    return this.#at >= 0 ? (this.#line[0] ?? null) : null;
  }

  /** How high they are in the air, 0 to 1. */
  get lift(): number {
    const share = (this.#at % HOP) / HOP;
    return this.#at < 0 || share < LAND ? 0 : Math.sin(((share - LAND) / (1 - LAND)) * Math.PI);
  }

  /** Whether they come down on both feet. */
  get both(): boolean {
    const hop = Math.floor(Math.max(this.#at, 0) / HOP);
    const row = ROWS[hop] ?? 0;
    return PAIRS.includes(row) || hop === TURN;
  }

  /** The stand of somebody in the line, by the order in which they came. */
  standOf(role: number): Stand | undefined {
    return this.#place.line[role];
  }

  reset(): void {
    this.#line = [];
    this.#at = -NEXT;
  }

  /** One step of those who are in it by now, in the order of the line in which they begin. */
  step(dt: number, members: readonly Walker<Mood>[]): void {
    // With one of them missing there is no game to be had.
    if (members.length < this.#place.line.length) {
      this.reset();
      return;
    }
    if (this.#line.length === 0) this.#line = members.map(({ who }) => who);
    const first = members.find(({ who }) => who === this.#line[0]);
    if (!first) {
      this.reset();
      return;
    }
    if (this.#at < 0 && first.mood !== this.#play) return;
    this.#at += dt;
    if (this.#at < 0) return;
    if (this.#at >= ROWS.length * HOP) {
      this.#moveUp(members);
      return;
    }
    this.#carry(first);
  }

  /** From the middle of one square to the next. */
  #carry({ body }: Walker<Mood>): void {
    const { start, size, line } = this.#place;
    const hop = Math.floor(this.#at / HOP);
    const share = (this.#at % HOP) / HOP;
    const to = ROWS[hop] ?? 0;
    // The first leap is from where one waits for one's turn.
    const waits = ((line[0]?.z ?? start.z) - start.z) / size;
    const from = hop === 0 ? waits : (ROWS[hop - 1] ?? 0);
    const along = share < LAND ? 0 : (share - LAND) / (1 - LAND);
    body.x = start.x;
    body.z = start.z + (from + (to - from) * along) * size;
    body.speed = 0;
    // Round they turn in the air over the last square but one.
    const back = hop > TURN;
    body.facing =
      hop === TURN + 1 && share < 0.6 ? Math.PI * (1 - share / 0.6) : back ? 0 : Math.PI;
  }

  /** The first goes to the end, past the others, and everybody else moves up. */
  #moveUp(members: readonly Walker<Mood>[]): void {
    const { line } = this.#place;
    const [first, ...rest] = this.#line;
    if (first === undefined) return;
    this.#line = [...rest, first];
    this.#at = -NEXT;
    this.#line.forEach((who, place) => {
      const walker = members.find((one) => one.who === who);
      const goal = line[place];
      if (!walker || !goal) return;
      const { x, z } = walker.body;
      const beside = { x: goal.x + 0.85, z: (z + goal.z) / 2 };
      const way = who === first ? [{ x: x + 0.7, z: z - 0.3 }, beside, goal] : [goal];
      walker.go(way, goal, this.#play, PACE);
    });
  }
}
