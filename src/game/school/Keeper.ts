import { SCHOOL, SCHOOL_BELLS, type SchoolTime } from '../../data/school';
import type { Spot } from '../navigation/Spot';
import { Walker } from '../pastimes/group/Walker';
import type { SchoolPlan } from './SchoolPlan';

export type KeeperMood = 'rest' | 'beat' | 'shelter';

/** The last stroke still rings: then he goes back to his stool. */
const RINGS = 1.1;

/**
 * Bác bảo vệ: he sits by the drum, gets up in good time, and beats three strokes when a lesson
 * begins or is over. If somebody else stands at the drum he leaves it to them. In a storm he waits
 * on the porch.
 */
export class Keeper {
  readonly walker: Walker<KeeperMood>;
  readonly #plan: SchoolPlan['keeper'];
  readonly #onStroke: (spot: Spot) => void;
  /** The bell that he has beaten last, how many strokes of it, and seconds since the last one. */
  #bell = -1;
  #strokes = 0;
  #since = Infinity;

  constructor(plan: SchoolPlan['keeper'], onStroke: (spot: Spot) => void) {
    this.#plan = plan;
    this.#onStroke = onStroke;
    this.walker = new Walker(0, plan.stool, ['rest', 'beat', 'shelter']);
    this.walker.put(plan.stool, 'rest');
  }

  /** Seconds since the drum was struck by him. */
  get sinceStroke(): number {
    return this.#since;
  }

  /** One step, while he is there. `taken`: somebody else stands before the drum. */
  step(dt: number, time: SchoolTime, taken: boolean, storms = false): void {
    const { walker } = this;
    const { drum, stool, porch } = this.#plan;
    this.#since += dt;
    const { ahead, every, strokes } = SCHOOL.drum;
    if (storms || walker.goal === porch) {
      const { old, storm } = SCHOOL.pace;
      if (!storms) walker.go([stool], stool, 'rest', old);
      else if (walker.goal !== porch) walker.go([stool, porch], porch, 'shelter', old + storm);
      return;
    }
    const next = SCHOOL_BELLS[(time.bell + 1) % SCHOOL_BELLS.length]?.part;
    const due = next === 'lesson' || next === 'recess' || next === 'out';
    if (walker.mood === 'rest') {
      this.#bell = time.bell;
      this.#strokes = 0;
      if (due && time.left <= ahead && time.left > ahead / 2 && !taken)
        walker.go([drum], drum, 'beat', SCHOOL.pace.old);
      return;
    }
    if (walker.mood !== 'beat') return;
    // He waits for the hour with the stick in the air.
    const rung = this.#bell !== time.bell;
    if (taken || (rung && this.#strokes >= strokes && this.#since >= RINGS)) {
      walker.go([stool], stool, 'rest', SCHOOL.pace.old);
      return;
    }
    if (!rung || this.#strokes >= strokes || time.since < this.#strokes * every) return;
    this.#strokes += 1;
    this.#since = 0;
    this.#onStroke(drum);
  }
}
