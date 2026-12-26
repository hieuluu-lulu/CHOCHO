import { MathUtils } from 'three';
import type { HouseDoor } from '../navigation/HomeRoads';

/** A door stays open for so long after the last one who needs it, and swings about so fast. */
const DOOR = { stays: 0.7, rate: 7 } as const;

/** A front door that somebody uses, and how far it is open, 0 to 1. */
export interface SwingingDoor {
  readonly door: HouseDoor;
  readonly open: number;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * The front doors of the houses that nobody else gets into: whoever lives there opens theirs, and
 * it falls shut behind them. Simulation only; `DoorsView` shows them.
 */
export class DoorWatch {
  readonly #doors = new Map<string, Mutable<SwingingDoor> & { stays: number }>();

  /** The doors that have been used, whether open now or not. */
  get doors(): Iterable<SwingingDoor> {
    return this.#doors.values();
  }

  /** Somebody goes in or out, in this step. */
  open(door: HouseDoor): void {
    if (!door.swings) return;
    const known = this.#doors.get(door.id);
    if (known) known.stays = DOOR.stays;
    else this.#doors.set(door.id, { door, open: 0, stays: DOOR.stays });
  }

  update(dt: number): void {
    for (const door of this.#doors.values()) {
      door.stays = Math.max(door.stays - dt, 0);
      const goal = door.stays > 0 ? 1 : 0;
      door.open = MathUtils.damp(door.open, goal, DOOR.rate, dt);
      if (goal === 0 && door.open < 0.004) door.open = 0;
    }
  }

  /** How many stand open, for the debug panel. */
  get count(): number {
    let count = 0;
    for (const { open } of this.#doors.values()) if (open > 0.1) count += 1;
    return count;
  }
}
