import { LESSON_STAGES, SCHOOL, type LessonStage } from '../../data/school';

const ROUND = LESSON_STAGES.reduce((sum, [, lasts]) => sum + lasts, 0);

/**
 * What a class is at in a lesson: they write, read out together, put up their hands, and one stands
 * up and answers, whom they all clap for. Whenever somebody comes in the whole class gets up.
 */
export class Classwork {
  #at = 0;
  #round = 0;
  /** Seconds since they got up for somebody, and since that somebody left. */
  #greets = Infinity;
  #without = Infinity;

  /** What they are doing, for how long already, and for how much longer. */
  get stage(): { readonly what: LessonStage; readonly since: number; readonly left: number } {
    let at = this.#at;
    for (const [what, lasts] of LESSON_STAGES) {
      if (at < lasts) return { what, since: at, left: lasts - at };
      at -= lasts;
    }
    return { what: 'write', since: 0, left: 0 };
  }

  /** Whose turn it is to answer, of `count` of them. */
  asked(count: number): number {
    return count > 0 ? (this.#round * 5 + 3) % count : -1;
  }

  /** How many seconds ago they stood up for whoever came in; Infinity if they have not. */
  get greeting(): number {
    return this.#greets < SCHOOL.greet.lasts ? this.#greets : Infinity;
  }

  reset(): void {
    [this.#at, this.#round, this.#greets] = [0, 0, Infinity];
  }

  /** `visited`: whether the player is in the room. */
  step(dt: number, visited: boolean): void {
    this.#greets += dt;
    if (visited && this.#without > SCHOOL.greet.again) this.#greets = 0;
    this.#without = visited ? 0 : this.#without + dt;
    // They sit down again before the lesson goes on.
    if (this.#greets < SCHOOL.greet.lasts) return;
    this.#at += dt;
    if (this.#at < ROUND) return;
    this.#at -= ROUND;
    this.#round += 1;
  }
}
