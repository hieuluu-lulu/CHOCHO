import type { Spot } from '../../navigation/Spot';
import { Kid } from '../football/Kid';
import type { Stand } from './Stand';

/** This close to a corner they turn towards the next one. */
const CORNER = 0.45;

/**
 * Somebody of the village who plays along in a game: where they are and what they are up to. In
 * every mood but `idle` and `running` the game says what they do. Whoever does not run to get
 * somewhere, but tiptoes or hops, has a mood for that.
 */
export class Walker<Mood extends string> {
  readonly who: number;
  readonly body: Kid;
  mood: Mood | 'idle' | 'running' = 'idle';
  /** Seconds in the mood they are in. */
  since = 0;
  readonly #home: Stand;
  /** The moods in which they turn the way one faces where they stand, besides `idle`. */
  readonly #settled: readonly Mood[];
  #way: readonly Spot[] = [];
  #at = 0;
  #goal: Stand;
  #pace = 0;
  /** What they do once they are there. */
  #then: Mood | 'idle' = 'idle';
  #walks = false;

  constructor(who: number, home: Stand, settled: readonly Mood[] = []) {
    this.who = who;
    this.#home = home;
    this.#goal = home;
    this.#settled = settled;
    this.body = new Kid(home.x, home.z, home.yaw);
  }

  get home(): Stand {
    return this.#home;
  }

  /** Where they are off to, or are already. */
  get goal(): Stand {
    return this.#goal;
  }

  /** Whether they are on their way somewhere, at a run or not. */
  get walks(): boolean {
    return this.#walks;
  }

  /** Off along a way that ends at `goal`, to do something there; at a run, or as `gait` says. */
  go(
    way: readonly Spot[],
    goal: Stand,
    then: Mood | 'idle',
    pace: number,
    gait: Mood | 'running' = 'running',
  ): void {
    [this.#way, this.#at, this.#goal, this.#then, this.#pace] = [way, 0, goal, then, pace];
    this.#enter(gait);
    this.#walks = true;
  }

  /** There all at once: nobody has seen how. */
  put(goal: Stand, mood: Mood | 'idle'): void {
    [this.#way, this.#goal] = [[], goal];
    const { body } = this;
    [body.x, body.z, body.facing, body.speed] = [goal.x, goal.z, goal.yaw, 0];
    body.remember();
    this.#enter(mood);
  }

  /** Stops right here, and turns to where `yaw` says if there is something to look at. */
  stay(mood: Mood | 'idle', yaw = this.#goal.yaw): void {
    this.#way = [];
    if (yaw !== this.#goal.yaw) this.#goal = { ...this.#goal, yaw };
    this.body.speed = 0;
    this.#enter(mood);
  }

  step(dt: number): void {
    const { body, mood } = this;
    body.remember();
    this.since += dt;
    if (!this.#walks) {
      if (mood === 'idle' || this.#settled.some((one) => one === mood))
        this.#face(this.#goal.yaw, dt);
      return;
    }
    const corner = this.#way[this.#at];
    if (!corner) {
      this.#way = [];
      body.speed = 0;
      this.#enter(this.#then);
      return;
    }
    const last = this.#at === this.#way.length - 1;
    const left = body.runTo(corner.x, corner.z, this.#pace, dt);
    if (left < (last ? 0.06 : CORNER)) this.#at += 1;
  }

  /** Turns on the spot towards somebody. */
  turnTo(x: number, z: number, dt: number): void {
    this.body.turnTo(x, z, dt);
  }

  /** What else changes with the mood. */
  protected settle(): void {
    // Nothing for most.
  }

  #face(yaw: number, dt: number): void {
    const { body } = this;
    body.turnTo(body.x - Math.sin(yaw), body.z - Math.cos(yaw), dt);
  }

  #enter(mood: Mood | 'idle' | 'running'): void {
    this.mood = mood;
    this.since = 0;
    this.#walks = false;
    this.settle();
  }
}
