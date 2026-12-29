import { MathUtils } from 'three';
import { figureAt, pointOn, type Course } from '../../../../shared/bikeCourses';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import type { Spot } from '../../navigation/Spot';
import { Kid } from '../football/Kid';
import type { Stand } from '../group/Stand';

/**
 * `gone`: nowhere to be seen. `rides`: on the way to somewhere. `waits`: in the saddle, a foot on
 * the ground. `races`: along the course. `parks`: gets off. `walks` and `stands`: on their feet.
 */
export type RiderMood = 'gone' | 'rides' | 'waits' | 'races' | 'walks' | 'stands';

const TURN = 3.4;
/** So close to a corner they turn towards the next one, and so close to the end they are there. */
const CORNER = 0.7;
const THERE = 0.07;
/** How quickly they catch up with where they are said to be, and how hard they pedal for it. */
const PULL = { back: 2.6, change: 7 } as const;
const GRAVITY = 9.81;
/** Feet in the air by more than this are on a ledge that they ride over. */
const STEP = 0.6;
const LANE_PACE = 1.7;

/** Somebody of the village with their bicycle: where the two are, and how they move. */
export class Rider {
  readonly who: number;
  readonly body: Kid;
  /** Where the bicycle stands while nobody sits on it. */
  readonly parked = { x: 0, z: 0, yaw: 0 };
  mood: RiderMood = 'gone';
  /** Seconds in it. */
  since = 0;
  /** Height of the ground under them, now and a step ago. */
  y = 0;
  previousY = 0;
  /** Meters along the course, and to the right of the middle of the road. */
  gone = 0;
  aside = 0;
  /** Lean into a bend, positive onto the left side, and how the nose points up on a slope. */
  lean = 0;
  pitch = 0;
  /** Meters rolled, for the wheels and the pedals. */
  rolled = 0;
  previousRolled = 0;
  /** How far they are out of the saddle, and how far a foot is down, from 0 to 1. */
  risen = 0;
  footed = 0;
  /** Their turn to move over for a bell, in seconds. */
  yields = 0;
  /** To which side they do. */
  side = 1;
  /** How far they have got with a look back over their shoulder; null while they look ahead. */
  glance: number | null = null;
  /** Seconds since they rang their bell. */
  rang = 9;
  /** How high above the ground they stand, on a crate; and which place that is. */
  lift = 0;
  place: number | null = null;
  readonly #heightAt: (x: number, z: number, from: number) => number;
  readonly #point = { x: 0, z: 0, yaw: 0 };
  #way: readonly Spot[] = [];
  #at = 0;
  #pace = 0;
  #end: Stand = { x: 0, z: 0, yaw: 0 };
  #then: RiderMood = 'waits';
  /** Where they walk to once they have got off, and how fast. */
  #afoot: { readonly to: Stand; readonly pace: number } | null = null;
  #lifted = 0;
  #ground = 0;

  /** `heightAt` is the ground at a spot for whoever comes from so high. */
  constructor(who: number, heightAt: (x: number, z: number, from: number) => number) {
    this.who = who;
    this.#heightAt = heightAt;
    this.body = new Kid(0, 0, 0);
  }

  get onBicycle(): boolean {
    return this.mood === 'rides' || this.mood === 'waits' || this.mood === 'races';
  }

  /** Whether they are where they were sent, and do nothing but wait there. */
  get settled(): boolean {
    return this.mood === 'waits' || this.mood === 'stands' || this.mood === 'gone';
  }

  /** Where they are off to, or are already. */
  get goal(): Stand {
    return this.#end;
  }

  get speed(): number {
    return this.body.speed;
  }

  /** There all at once, on the bicycle or on their feet: nobody has seen how. */
  put({ x, z, yaw }: Stand, mood: 'waits' | 'stands' | 'gone'): void {
    const { body } = this;
    [body.x, body.z, body.facing, body.speed] = [x, z, yaw, 0];
    body.remember();
    this.#end = { x, z, yaw };
    this.#afoot = null;
    this.#ground = this.#heightAt(x, z, STEP);
    [this.lift, this.#lifted] = [0, 0];
    this.y = this.previousY = this.#ground;
    this.glance = null;
    [this.lean, this.pitch, this.risen, this.footed] = [0, 0, 0, mood === 'waits' ? 1 : 0];
    this.#enter(mood);
  }

  park({ x, z, yaw }: Stand): void {
    [this.parked.x, this.parked.z, this.parked.yaw] = [x, z, yaw];
  }

  /** Off along these corners, on the bicycle or on foot, to wait there, or to be gone. */
  go(
    way: readonly Spot[],
    end: Stand,
    pace: number,
    how: 'rides' | 'walks',
    then: RiderMood,
  ): void {
    [this.#way, this.#at, this.#end, this.#pace, this.#then] = [[...way, end], 0, end, pace, then];
    this.#afoot = null;
    this.lift = 0;
    this.#enter(how);
  }

  /** Off to where the bicycle is parked, and on from there on foot. */
  goThenWalk(spot: Stand, pace: number, to: Stand, walk: number): void {
    this.go([], spot, pace, 'rides', 'waits');
    this.#afoot = { to, pace: walk };
  }

  /** Into the race, from wherever they are. */
  race(course: Course, gone: number, aside: number): void {
    if (this.mood !== 'races') {
      if (this.mood !== 'waits') {
        const at = pointOn(course, gone, aside, this.#point);
        this.put(at, 'waits');
      }
      this.#enter('races');
    }
    this.gone = gone;
    this.aside = aside;
  }

  /** One step on the way to somewhere, or while they wait. */
  step(dt: number): void {
    const { body } = this;
    body.remember();
    this.previousY = this.y;
    this.previousRolled = this.rolled;
    this.since += dt;
    this.rang += dt;
    this.yields = Math.max(this.yields - dt, 0);
    const down = this.mood === 'waits' && this.since > 0.12 ? 1 : 0;
    this.footed = MathUtils.damp(this.footed, down, 9, dt);
    if (this.mood !== 'races') {
      this.lean = MathUtils.damp(this.lean, 0, 8, dt);
      this.pitch = MathUtils.damp(this.pitch, 0, 8, dt);
      this.risen = MathUtils.damp(this.risen, 0, 6, dt);
    }
    if (this.mood === 'rides' || this.mood === 'walks') this.#onTheWay(dt);
    else if (this.mood !== 'races') {
      body.speed = 0;
      if (this.mood === 'stands')
        body.facing = moveTowardsAngle(body.facing, this.#end.yaw, 7 * dt);
    }
    if (this.mood === 'gone') return;
    this.#lifted = MathUtils.damp(this.#lifted, this.lift, 9, dt);
    // The crate is not there for anybody else: whoever stands on it does so by themselves.
    this.#ground = this.#heightAt(body.x, body.z, this.#ground + STEP);
    this.y = this.#ground + this.#lifted;
  }

  /**
   * One step of the race: towards where they are said to be, `goal` meters from the start, at a
   * pace of so much; and so far to the side.
   */
  follow(dt: number, course: Course, goal: number, pace: number, aside: number): void {
    const { body } = this;
    const wanted = Math.max(pace + (goal - this.gone) * PULL.back, 0);
    body.speed += (wanted - body.speed) * Math.min(PULL.change * dt, 1);
    // Whoever has fallen far behind the news is put there: this window has slept.
    if (Math.abs(goal - this.gone) > 12) this.gone = goal;
    this.gone += body.speed * dt;
    this.rolled += body.speed * dt;
    const reach = LANE_PACE * dt * Math.min(body.speed / 3, 1);
    this.aside += MathUtils.clamp((aside - this.aside) * 3 * dt, -reach, reach);
    const { x, z, yaw } = pointOn(course, this.gone, this.aside, this.#point);
    [body.x, body.z] = [x, z];
    const before = body.facing;
    // The bicycle points a little to where it is moved over.
    const drift = MathUtils.clamp((aside - this.aside) * 0.16, -0.14, 0.14);
    const heading = body.speed > 0.2 ? yaw - drift : before;
    body.facing = moveTowardsAngle(before, heading, 5 * dt);
    const bend = (yaw - this.#lastYaw + Math.PI * 3) % (Math.PI * 2);
    this.#lastYaw = yaw;
    const rate = (bend - Math.PI) / dt;
    const lean = MathUtils.clamp(Math.atan((rate * body.speed) / GRAVITY), -0.3, 0.3);
    this.lean = MathUtils.damp(this.lean, lean, 7, dt);
    const slope = Math.atan(figureAt(course, 'grades', this.gone));
    this.pitch = MathUtils.damp(this.pitch, slope, 9, dt);
  }

  #lastYaw = 0;

  #onTheWay(dt: number): void {
    const { body } = this;
    const corner = this.#way[this.#at];
    if (!corner) {
      const then = this.#afoot;
      if (this.mood === 'rides' && then) {
        body.facing = this.#end.yaw;
        this.park(this.#end);
        this.go([], then.to, then.pace, 'walks', 'stands');
      } else this.#enter(this.#then);
      return;
    }
    const last = this.#at === this.#way.length - 1;
    const [dx, dz] = [corner.x - body.x, corner.z - body.z];
    const left = Math.hypot(dx, dz);
    if (left < (last ? THERE : CORNER)) {
      this.#at += 1;
      return;
    }
    const before = body.facing;
    // The last bit they roll straight into place, whichever way that is.
    const rolls = last && left < 0.9 && this.mood === 'rides';
    const heading = rolls ? this.#end.yaw : Math.atan2(-dx, -dz);
    body.facing = moveTowardsAngle(before, heading, TURN * (this.mood === 'walks' ? 2.4 : 1) * dt);
    // Round a corner it is slow, and slower the sharper it is.
    const off = Math.abs(
      moveTowardsAngle(body.facing, Math.atan2(-dx, -dz), Math.PI) - body.facing,
    );
    const turning = this.mood === 'rides' ? Math.max(1 - off * 0.7, 0.25) : 1;
    const wanted = Math.min(this.#pace * turning, last ? Math.max(left * 2.6, 0.35) : this.#pace);
    body.speed += MathUtils.clamp(wanted - body.speed, -9 * dt, 4.5 * dt);
    const step = Math.min(body.speed * dt, left);
    body.x += (dx / left) * step;
    body.z += (dz / left) * step;
    this.rolled += step;
    if (this.mood === 'rides') {
      const lean = MathUtils.clamp(((body.facing - before) / dt) * body.speed * 0.045, -0.2, 0.2);
      this.lean = MathUtils.damp(this.lean, lean, 6, dt);
    }
  }

  #enter(mood: RiderMood): void {
    this.mood = mood;
    this.since = 0;
  }
}
