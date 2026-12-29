import type { Motion } from '../../shared/motion';
import type { Report } from '../../shared/report';
import { createMoment, mixMoments, writeMoment, type Moment } from './Moment';

/**
 * How far behind the latest report a friend is shown, in seconds. Reports come every 0.05 s, and
 * not evenly: with two of them in hand there is always one to go towards.
 */
const DELAY = 0.12;
/**
 * Of somebody far off in xóm chung fewer reports come. They are shown as much later as it takes to
 * have one to go towards all the same: so many times the pause between two, and a little more, but
 * never later than this. It changes by no more than so much in a second, which nobody sees.
 */
const SPARSE = { share: 1.5, more: 0.045, most: 0.6, change: 0.25, forget: 0.15 } as const;
/** Reports kept: more than a second of them. */
const KEPT = 24;
/** Further off than this, in seconds, the clock is set anew; below it runs a little faster or slower. */
const SNAP = 0.4;
const NUDGE = 1.5;
/** Without a report for so long, in seconds, or for so many pauses, a friend has stopped. */
const SILENCE = 0.35;
const PAUSES = 3;

const within = (value: number, least: number, most: number): number =>
  Math.min(Math.max(value, least), most);

/**
 * The way a friend moves, put together from the reports of their window: it plays them back a
 * moment late, evenly, however unevenly they arrive. Times in reports are those of the friend's
 * own game, which stands still while it is paused.
 */
export class RemoteTrack {
  /** As they are shown now, with whatever they keep. */
  readonly shown = createMoment();
  readonly #reports = Array.from({ length: KEPT }, createMoment);
  /** Where the next report goes, and how many there are. */
  #next = 0;
  #count = 0;
  #playhead = 0;
  #sinceReport = 0;
  /** Seconds between two reports of late, and by how much they are shown after the last. */
  #pause = 0;
  #delay: number = DELAY;

  /** How they look now. */
  get motion(): Motion {
    return this.shown.motion;
  }

  /** Whether anything is known of them yet. */
  get known(): boolean {
    return this.#count > 0;
  }

  /** As they have told it last: a moment later than they are shown. Null while nothing is known. */
  get latest(): Readonly<Motion> | null {
    return this.#at(0)?.motion ?? null;
  }

  /** No report has come for a while: they are in a menu, or out of reach. */
  get silent(): boolean {
    return this.#sinceReport > Math.max(SILENCE, this.#pause * PAUSES);
  }

  /** Takes in a report. */
  push(report: Report): void {
    const latest = this.#at(0);
    const { time } = report.motion;
    if (latest) {
      // Another visit of theirs has another clock.
      const back = latest.motion.time - time;
      if (back > 1) this.#count = 0;
      else if (back >= 0) return;
      else {
        const pause = Math.min(-back, SPARSE.most);
        this.#pause = Math.max(pause, this.#pause + (pause - this.#pause) * SPARSE.forget);
      }
    }
    const slot = this.#reports[this.#next];
    if (!slot) return;
    writeMoment(report, slot);
    this.#next = (this.#next + 1) % KEPT;
    this.#count = Math.min(this.#count + 1, KEPT);
    this.#sinceReport = 0;
    if (this.#count === 1) this.#playhead = time;
  }

  /** Goes on by `seconds`, and works out how they look then. */
  advance(seconds: number): void {
    const latest = this.#at(0);
    if (!latest) return;
    this.#sinceReport += seconds;
    const { share, more, most, change } = SPARSE;
    const delay = within(this.#pause * share + more, DELAY, most);
    const step = change * seconds;
    this.#delay += within(delay - this.#delay, -step, step);
    const due = latest.motion.time + this.#sinceReport - this.#delay;
    const off = due - this.#playhead;
    if (Math.abs(off) > SNAP) this.#playhead = due;
    else this.#playhead += seconds + off * Math.min(NUDGE * seconds, 1);
    // Nobody knows what comes after the latest report.
    this.#playhead = Math.min(this.#playhead, latest.motion.time);
    this.#sample(this.#playhead, this.shown);
  }

  /**
   * Writes into `out` how things will be shown `ahead` seconds from now, for a step of the
   * simulation, which is that much ahead of what is drawn. Shows nothing by itself.
   */
  peek(ahead: number, out: Moment): void {
    this.#sample(this.#playhead + ahead, out);
  }

  #sample(time: number, out: Moment): void {
    let after = this.#at(0);
    for (let age = 1; after && age < this.#count; age += 1) {
      const before = this.#at(age);
      if (!before) break;
      const start = before.motion.time;
      if (start <= time) {
        const share = Math.min((time - start) / (after.motion.time - start), 1);
        mixMoments(before, after, share, out);
        return;
      }
      after = before;
    }
    if (after) mixMoments(after, after, 1, out);
  }

  /** The report that `age` others came after. */
  #at(age: number): Moment | undefined {
    if (age >= this.#count) return undefined;
    return this.#reports[(this.#next - 1 - age + KEPT * 2) % KEPT];
  }
}
