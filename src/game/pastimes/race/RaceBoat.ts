import { MathUtils } from 'three';
import type { RaceSide, RaceState } from '../../../../shared/boatRace';
import { RACE_BOAT } from '../../../data/race';
import { wrapAngle } from '../../entities/Fauna/AnimalBody';
import { heaveAt, surgeAt } from './raceBeat';
import { onBoard, type BoatSpot, type RaceCourse } from './raceCourse';

/** The river stands this high. */
export const RACE_WATER_LEVEL = 0.05;
/** At home they take it easy: so fast over the line and back to the pier, unless a race is due. */
const HOMEWARD = { easy: 2.7, hurried: 6.2, berth: 1.7, quick: 2.4, slows: 1.5 } as const;
/** Up to the line they go as fast as they have to, to lie still there so long before the start. */
const TO_LINE = { most: 3.8, spare: 1.2, slows: 2.2 } as const;
/** With nobody at the paddles a boat glides on, slower and slower, down to this. */
const GLIDE = { slowest: 0.45, slows: 0.55 } as const;
/** With every pull the bow comes up so far, in radians, and goes down again so quickly. */
const HEAVE = { most: 0.034, falls: 6 } as const;
/** Whoever has not gone far yet backs up instead of going all the way round the post. */
const BACK_UP = 34;
/** However late something is told, a boat catches up with it like this; and from too far at once. */
const CATCH_UP = { rate: 11, most: 24 } as const;
const THERE = 0.02;
/** The quay ends so far ahead of the boat that lies at it, for its stern and for its last bench. */
const CLEAR = [1.4, 3.8] as const;

/** Where a boat is to go when nobody races. */
export type Mooring = 'berth' | 'start';

/** One of the two boats, as far as it has been rowed; where that is only the course knows. */
export class RaceBoat {
  readonly side: RaceSide;
  readonly #course: RaceCourse;
  readonly #spot: BoatSpot = { x: 0, z: 0, yaw: 0 };
  readonly #before: BoatSpot = { x: 0, z: 0, yaw: 0 };
  /** Meters that it has been rowed since the start; less than 0 on its way there from the pier. */
  rowed: number;
  #previous: number;
  /** Meters per second over the water, less than 0 astern. */
  speed = 0;
  /** How far the bow is up, in radians. */
  #tilt = 0;
  #previousTilt = 0;

  constructor(side: RaceSide, course: RaceCourse) {
    this.side = side;
    this.#course = course;
    this.rowed = this.#previous = -course.berth;
  }

  get moored(): boolean {
    return this.rowed <= THERE - this.#course.berth;
  }

  /**
   * From 0, at the pier, to 1, clear of it: only then the steering oar goes in, and so do the
   * paddles on the side of the quay.
   */
  get clear(): number {
    const { smoothstep } = MathUtils;
    return smoothstep(this.rowed + this.#course.berth, ...CLEAR);
  }

  /** Whether it is behind the start, on its way from the pier or to it. */
  get atHome(): boolean {
    return this.rowed <= THERE;
  }

  /** Where it is `alpha` of the way from the last step to this one. */
  at(alpha: number, out: BoatSpot): BoatSpot {
    if (alpha >= 1) return this.#course.at(this.side, this.rowed, out);
    const { lerp } = MathUtils;
    this.#course.at(this.side, this.#previous, this.#before);
    this.#course.at(this.side, this.rowed, this.#spot);
    out.x = lerp(this.#before.x, this.#spot.x, alpha);
    out.z = lerp(this.#before.z, this.#spot.z, alpha);
    out.yaw = this.#before.yaw + wrapAngle(this.#spot.yaw - this.#before.yaw) * alpha;
    return out;
  }

  tiltAt(alpha: number): number {
    return MathUtils.lerp(this.#previousTilt, this.#tilt, Math.min(alpha, 1));
  }

  /** The place of something in the boat, now, and over the water. */
  inside(
    { x, y = RACE_BOAT.seat, z }: { readonly x: number; readonly y?: number; readonly z: number },
    out: { x: number; y: number; z: number },
  ): void {
    this.at(1, this.#spot);
    onBoard(this.#spot, { x, z }, out);
    out.y = RACE_WATER_LEVEL + y - z * this.#tilt;
  }

  /** Races along with what is told; `share` is how much of the beat is over. */
  race({ gone, before }: RaceState, share: number, dt: number): void {
    this.#previous = this.rowed;
    this.#previousTilt = this.#tilt;
    this.#tilt = heaveAt(share) * HEAVE.most;
    const [from, to] = [before[this.side], gone[this.side]];
    const goal = from + (to - from) * surgeAt(share);
    this.rowed =
      Math.abs(goal - this.rowed) > CATCH_UP.most
        ? goal
        : Math.max(MathUtils.damp(this.rowed, goal, CATCH_UP.rate, dt), Math.min(this.rowed, goal));
    if (this.rowed - this.#previous > CATCH_UP.most / 2) this.#previous = this.rowed;
    this.speed = (this.rowed - this.#previous) / dt;
  }

  /**
   * Home, by whichever way is shorter, and up to the start or back to the pier; within `left`
   * seconds, if they can make it. `waits`: somebody is still getting in or out.
   */
  goHome(goal: Mooring, dt: number, left: number, waits = false): void {
    this.#settle(dt);
    const { loop, berth } = this.#course;
    const { easy, hurried, berth: slow, quick } = HOMEWARD;
    const home = goal === 'start' ? 0 : -berth;
    const out = this.rowed > THERE;
    const round = out && this.rowed > BACK_UP;
    const way = round ? loop - this.rowed : home - this.rowed;
    const far = Math.abs(way);
    if (far < THERE || (waits && !out)) {
      this.speed = 0;
      if (round) this.#arrive();
      return;
    }
    const up = !out && goal === 'start';
    const due = far / Math.max(left - (up ? TO_LINE.spare : 1.5), 0.5);
    const pace = up
      ? MathUtils.clamp(due, slow, TO_LINE.most)
      : out
        ? MathUtils.clamp(due, easy, hurried)
        : slow;
    const slows = up ? TO_LINE.slows : HOMEWARD.slows;
    // It takes a while to stop that much wood.
    const most = Math.min(pace, Math.sqrt(2 * slows * far) + 0.05);
    this.speed = MathUtils.damp(this.speed, Math.sign(way) * most, quick, dt);
    const step = this.speed * dt;
    this.rowed += Math.abs(step) > far ? way : step;
    if (round && loop - this.rowed < THERE) this.#arrive();
  }

  /** The race is over, and nobody paddles: it glides on for a while. */
  glide(dt: number): void {
    this.#settle(dt);
    if (!(this.rowed > THERE)) {
      this.speed = 0;
      return;
    }
    this.speed = Math.max(this.speed - this.speed * GLIDE.slows * dt, GLIDE.slowest);
    this.rowed = Math.min(this.rowed + this.speed * dt, this.#course.loop);
    if (this.#course.loop - this.rowed < THERE) this.#arrive();
  }

  /** Back at the pier, all at once: nobody has seen it. */
  reset(): void {
    this.rowed = this.#previous = -this.#course.berth;
    this.speed = this.#tilt = this.#previousTilt = 0;
  }

  /** Nobody pulls: the bow comes down again. */
  #settle(dt: number): void {
    this.#previous = this.rowed;
    this.#previousTilt = this.#tilt;
    this.#tilt = MathUtils.damp(this.#tilt, 0, HEAVE.falls, dt);
  }

  /** Once round is where it all began. */
  #arrive(): void {
    this.rowed = Math.min(this.rowed - this.#course.loop, 0);
    this.#previous -= this.#course.loop;
  }
}
