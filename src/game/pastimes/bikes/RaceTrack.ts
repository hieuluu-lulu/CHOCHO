import {
  courseOf,
  figureAt,
  follow,
  gateAt,
  gatesOf,
  type Course,
  type CourseId,
} from '../../../../shared/bikeCourses';
import { placeInLane } from '../../../../shared/bikeRace';
import { BIKE_CONFIG } from '../../../data/bikeRace';

const { course: CONFIG } = BIKE_CONFIG;
/** So far back and ahead somebody is looked for in one step. */
const REACH = { back: 8, ahead: 6 } as const;

/**
 * How far somebody is along a course, from where they are seen: through its gates in their order,
 * and never beyond one that they have not come through.
 */
export class RaceTrack {
  readonly #found = { gone: 0, aside: 0 };
  #course: Course | null = null;
  #gone = 0;
  #gates = 0;

  get course(): Course | null {
    return this.#course;
  }

  /** Meters from the start. */
  get gone(): number {
    return this.#gone;
  }

  /** Off the middle of the road, to the right for positive. */
  get aside(): number {
    return this.#found.aside;
  }

  get gates(): number {
    return this.#gates;
  }

  get isHome(): boolean {
    return this.#course !== null && this.#gates >= gatesOf(this.#course);
  }

  /** So far beyond the edge of the road they are; 0 on it. */
  get off(): number {
    if (!this.#course) return 0;
    const room = figureAt(this.#course, 'rooms', this.#gone);
    return Math.max(Math.abs(this.#found.aside) - room - CONFIG.verge, 0);
  }

  /** At the line, in their lane. */
  begin(id: CourseId, lane: number): void {
    this.#course = courseOf(id);
    this.#gone = -placeInLane(lane).behind;
    this.#found.aside = placeInLane(lane).aside;
    this.#gates = 0;
  }

  /** Where they are said to be: at least through so many gates. */
  confirm(gates: number): void {
    if (!this.#course || gates <= this.#gates) return;
    this.#gates = gates;
    this.#gone = Math.max(this.#gone, gateAt(this.#course, gates - 1));
  }

  /** Back at the last gate they have come through, or at the line. Returns how far that is. */
  putBack(): number {
    if (!this.#course) return 0;
    this.#gone = this.#gates === 0 ? 0 : gateAt(this.#course, this.#gates - 1) + 0.6;
    this.#found.aside = 0;
    return this.#gone;
  }

  /**
   * One step, at whose end they are here. Returns how long before that they came through the next
   * gate; null if they did not.
   */
  step(dt: number, x: number, z: number): number | null {
    const course = this.#course;
    if (!course) return null;
    const next = this.isHome ? Infinity : gateAt(course, this.#gates);
    const last = this.#gates === 0 ? -REACH.back : gateAt(course, this.#gates - 1) - 2;
    const from = Math.max(this.#gone - REACH.back, last);
    const to = this.#gone + REACH.ahead;
    follow(course, x, z, from, to, this.#found);
    const before = this.#gone;
    const { gone, aside } = this.#found;
    if (gone < next) {
      this.#gone = gone;
      return null;
    }
    // Past it on the wrong side of a hedge is not through it.
    if (Math.abs(aside) > figureAt(course, 'rooms', next) + CONFIG.gate) {
      this.#gone = Math.min(gone, next - 0.01);
      return null;
    }
    this.#gone = gone;
    this.#gates += 1;
    const part = gone - before > 1e-6 ? (gone - next) / (gone - before) : 0;
    return Math.min(Math.max(part, 0), 1) * dt;
  }
}
