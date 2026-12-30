import { COURSE_IDS, type CourseId } from '../../../shared/bikeCourses';
import type { TimeKeeper } from '../pastimes/bikes/BikeRace';

/** The best time the player has ridden on each course, in hundredths of a second. */
export class LapTimes implements TimeKeeper {
  readonly #best = new Map<CourseId, number>();
  readonly #onChange: () => void;

  constructor(onChange: () => void) {
    this.#onChange = onChange;
  }

  bestOf(course: CourseId): number | null {
    return this.#best.get(course) ?? null;
  }

  /** Returns whether it is the best one so far. Nobody is through in no time at all. */
  record(course: CourseId, hundredths: number): boolean {
    const best = this.bestOf(course);
    if (hundredths <= 0 || (best !== null && best <= hundredths)) return false;
    this.#best.set(course, hundredths);
    this.#onChange();
    return true;
  }

  restore(saved: Readonly<Record<string, number>>): void {
    this.#best.clear();
    for (const course of COURSE_IDS) {
      const time = saved[course];
      if (time !== undefined && time > 0) this.#best.set(course, time);
    }
  }

  save(): Readonly<Record<string, number>> {
    return Object.fromEntries(this.#best);
  }
}
