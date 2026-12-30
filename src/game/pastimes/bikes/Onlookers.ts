import { MathUtils } from 'three';
import { BIKE_CONFIG } from '../../../data/bikeRace';
import type { Spot } from '../../navigation/Spot';
import type { Stand } from '../group/Stand';
import { Walker } from '../group/Walker';
import type { BikePlace } from './BikePlace';

/** Nowhere to be seen: at home, or somewhere in the fields. */
export type Onlooker = Walker<'gone'>;

/** Whoever comes by, or is honoured, and how far along the course they are. */
export interface Attraction extends Spot {
  readonly speed: number;
}

/** What is going on, for those who have come to see it. */
export interface Spectacle {
  /** Whether there is a race, or about to be one; and whether it is too late to walk there. */
  readonly on: boolean;
  readonly under: boolean;
  /** Whether everybody at the line has something to clap at, whoever comes by. */
  readonly honours: boolean;
  /** Those who are on the road. */
  readonly riders: readonly Attraction[];
  /** The stands along the course that are the next ones for this window's player. */
  readonly stands: readonly Stand[];
  readonly next: number;
}

/** So many stand along the course at a time; the first ones run ahead when everybody is past. */
export const FAN_COUNT = 5;
const PACE = { comes: 1.7, serves: 2.6, leaves: 1.5 } as const;
/** The first of those at the line has a tray with glasses of nước mía. */
export const SERVER = 0;
/** One after the other through the gate. */
const APART = 1.1;
/** Heads turn after whoever comes by, but not all the way round. */
const NECK = 1.15;

/**
 * Those who look on: some at the line with whoever has the flag and whoever beats the drum, and
 * some along the course. They come out of the gate when somebody has called for a race, cheer for
 * whoever comes by, and go home when it is over. Nobody appears or vanishes before one's eyes.
 */
export class Onlookers {
  /** Those who look on at the line, then whoever has the flag, then whoever beats the drum. */
  readonly atLine: readonly Onlooker[];
  readonly fans: readonly Onlooker[];
  /** How beside themselves they are, and how far their heads are turned, those at the line first. */
  readonly joy: Float32Array;
  readonly heed: Float32Array;
  readonly #place: BikePlace;
  readonly #sees: (x: number, z: number) => boolean;
  /** Which of the stands along the course each of the fans is at. */
  readonly #stands: Int16Array;

  constructor(place: BikePlace, sees: (x: number, z: number) => boolean) {
    this.#place = place;
    this.#sees = sees;
    const goals = [...place.crowd, place.flag, place.drummer];
    this.atLine = goals.map((goal, index) => new Walker<'gone'>(index, goal));
    const [first] = goals;
    this.fans = Array.from(
      { length: FAN_COUNT },
      (_, index) => new Walker<'gone'>(goals.length + index, first ?? { x: 0, z: 0, yaw: 0 }),
    );
    for (const one of [...this.atLine, ...this.fans]) one.mood = 'gone';
    this.joy = new Float32Array(goals.length + FAN_COUNT);
    this.heed = new Float32Array(goals.length + FAN_COUNT);
    this.#stands = new Int16Array(FAN_COUNT).fill(-1);
  }

  /** The numbers of those two among whoever is at the line. */
  get flagger(): number {
    return this.atLine.length - 2;
  }

  get drummer(): number {
    return this.atLine.length - 1;
  }

  step(dt: number, show: Spectacle): void {
    this.atLine.forEach((one, index) => {
      one.step(dt);
      const goal = (show.honours ? this.#meanwhile(index) : null) ?? one.home;
      if (show.on) this.#come(one, index, goal, show.under);
      else this.#leave(one);
      this.#enjoy(dt, one, index, show);
    });
    this.fans.forEach((one, index) => {
      one.step(dt);
      this.#follow(one, index, show);
      this.#enjoy(dt, one, this.atLine.length + index, show);
    });
  }

  reset(): void {
    for (const one of [...this.atLine, ...this.fans]) one.mood = 'gone';
    this.#stands.fill(-1);
    this.joy.fill(0);
    this.heed.fill(0);
  }

  /** The one with the tray goes over to those who have earned a glass, and the one with the flag
   * out of their way. */
  #meanwhile(index: number): Stand | null {
    if (index === SERVER) return this.#place.serving;
    return index === this.flagger ? this.#place.clear : null;
  }

  #come(one: Onlooker, index: number, goal: Stand, under: boolean): void {
    if (one.mood === 'running' && one.goal === goal) {
      // It has begun without them: whoever is not looked at is there already.
      const { x, z } = one.body;
      if (under && !this.#sees(x, z) && !this.#sees(goal.x, goal.z)) one.put(goal, 'idle');
      return;
    }
    if (one.mood !== 'gone') {
      if (one.goal !== goal) one.go([goal], goal, 'idle', PACE.serves);
      return;
    }
    const [start] = this.#place.gate;
    if (!start) return;
    if (under || this.#sees(start.x, start.z)) {
      if (!this.#sees(goal.x, goal.z)) one.put(goal, 'idle');
      return;
    }
    one.put({ x: start.x + (index % 2) * 0.7 - 0.35, z: start.z - index * APART, yaw: 0 }, 'gone');
    one.go([...this.#place.gate, goal], goal, 'idle', PACE.comes + (index % 3) * 0.1);
  }

  #leave(one: Onlooker): void {
    if (one.mood === 'gone') return;
    const { x, z } = one.body;
    if (!this.#sees(x, z)) {
      one.mood = 'gone';
      return;
    }
    const [end] = this.#place.gate;
    if (!end || (one.mood === 'running' && one.goal.z === end.z)) return;
    one.go([...this.#place.gate].reverse(), { ...end, yaw: 0 }, 'gone', PACE.leaves);
  }

  /** To the next of the stands that are theirs, as soon as nobody sees them go. */
  #follow(fan: Onlooker, index: number, { on, stands, next }: Spectacle): void {
    let at = on ? next + ((((index - next) % FAN_COUNT) + FAN_COUNT) % FAN_COUNT) : -1;
    if (at >= stands.length) at = on ? (this.#stands[index] ?? -1) : -1;
    if (at === this.#stands[index]) return;
    const { x, z } = fan.body;
    if (fan.mood !== 'gone' && this.#sees(x, z)) return;
    const goal = stands[at];
    if (goal && this.#sees(goal.x, goal.z)) return;
    this.#stands[index] = at;
    if (goal) fan.put(goal, 'idle');
    else fan.mood = 'gone';
  }

  #enjoy(dt: number, one: Onlooker, index: number, show: Spectacle): void {
    const { x, z, facing } = one.body;
    let [near, turn] = [BIKE_CONFIG.cheers.reach * 1.8, 0];
    let cheers = show.honours && index < this.atLine.length && one.mood === 'idle';
    if (one.mood === 'idle')
      for (const rider of show.riders) {
        const away = Math.hypot(rider.x - x, rider.z - z);
        if (away >= near) continue;
        near = away;
        const heading = Math.atan2(x - rider.x, z - rider.z) - facing;
        turn = Math.atan2(Math.sin(heading), Math.cos(heading));
        if (away < BIKE_CONFIG.cheers.reach && rider.speed > 1) cheers = true;
      }
    this.joy[index] = MathUtils.damp(this.joy[index] ?? 0, cheers ? 1 : 0, cheers ? 7 : 2.2, dt);
    const heed = MathUtils.clamp(turn, -NECK, NECK);
    this.heed[index] = MathUtils.damp(this.heed[index] ?? 0, heed, 6, dt);
  }
}
