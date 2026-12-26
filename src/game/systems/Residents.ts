import { MEAL_TIMES, type VillageHour } from '../../data/evening';
import type { FolkPlacement } from '../../data/folk';
import type { Folk } from '../entities/Folk/Folk';
import type { Hush } from './Hush';

type Hour = NonNullable<FolkPlacement['when']> | 'day';

/** One of a family, as they are by day, at the table, and in bed. */
interface Resident {
  readonly places: ReadonlyMap<Hour, Folk>;
  at: Hour;
}

/**
 * The families in the houses that one can go into. Each of them is there in several places, of
 * which only one is taken: at work by day, at the table at noon and in the evening, in bed at night.
 * They get up from one and are at the next while nobody looks: not a step of it is ever seen.
 */
export class Residents {
  readonly #hush: Hush;
  readonly #residents: Resident[] = [];

  constructor(hush: Hush) {
    this.#hush = hush;
  }

  /** A whole family, whose places are told apart by `seed` and `when`. */
  add(people: readonly Folk[]): void {
    const bySeed = new Map<number, Map<Hour, Folk>>();
    for (const person of people) {
      const { seed, when = 'day' } = person.placement;
      const places = bySeed.get(seed) ?? new Map<Hour, Folk>();
      places.set(when, person);
      bySeed.set(seed, places);
      person.home = when !== 'day';
      if (person.home) person.sink();
    }
    for (const places of bySeed.values()) this.#residents.push({ places, at: 'day' });
  }

  /** One step. In the very first, `fresh`, nobody has been seen yet. */
  update(hour: VillageHour | null, fresh: boolean): void {
    const wanted = this.#hourOf(hour);
    for (const resident of this.#residents) {
      const { places, at } = resident;
      // Whoever has no place at the table stays where they are.
      const goal = places.has(wanted) ? wanted : 'day';
      const [from, to] = [places.get(at), places.get(goal)];
      if (goal === at || !from || !to) continue;
      const seen = [from, to].some(({ placement: { x, z } }) => this.#hush.sees(x, z));
      if (seen && !fresh) continue;
      from.home = true;
      from.sink();
      to.comeBack();
      resident.at = goal;
    }
  }

  #hourOf(hour: VillageHour | null): Hour {
    if (this.#hush.asleep) return 'night';
    const time = hour?.time;
    if (time === undefined) return 'day';
    return MEAL_TIMES.some(([from, to]) => time >= from && time < to) ? 'meal' : 'day';
  }
}
