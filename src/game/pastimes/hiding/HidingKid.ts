import { HIDE_CONFIG as CONFIG } from '../../../data/hiding';
import type { Spot } from '../../navigation/Spot';
import { Kid } from '../football/Kid';
import type { Stand } from './HidePlace';

/**
 * `idle`: stands about at the arch. `running`: on the way somewhere. `counting`: with the eyes
 * shut. `hidden`: dressed up, among the people. `joy`: was found, and laughs about it. `looking`:
 * looks about for somebody; `pointing`: has seen them.
 */
export type KidMood = 'idle' | 'running' | 'counting' | 'hidden' | 'joy' | 'looking' | 'pointing';

/** This close to a corner they turn towards the next one. */
const CORNER = 0.45;

/** One of the children of the village who play trốn tìm: where they are and what they are up to. */
export class HidingKid {
  readonly who: number;
  readonly body: Kid;
  mood: KidMood = 'idle';
  /** Who they pass themselves off as; 0 while they are only themselves. */
  guise = 0;
  /** How much they give themselves away at the moment, 0 to 1: they giggle, and peep. */
  tell = 0;
  /** Seconds in the mood they are in. */
  since = 0;
  readonly #home: Stand;
  #way: readonly Spot[] = [];
  #at = 0;
  #goal: Stand;
  #pace: number = CONFIG.kid.run;
  /** What they do once they are there. */
  #then: KidMood = 'idle';

  constructor(who: number, home: Stand) {
    this.who = who;
    this.#home = home;
    this.#goal = home;
    this.body = new Kid(home.x, home.z, home.yaw);
  }

  get home(): Stand {
    return this.#home;
  }

  /** Where they are off to, or are already. */
  get goal(): Stand {
    return this.#goal;
  }

  /** Off along a way that ends at `goal`, to do something there. */
  go(way: readonly Spot[], goal: Stand, then: KidMood, pace: number = CONFIG.kid.run): void {
    [this.#way, this.#at, this.#goal, this.#then, this.#pace] = [way, 0, goal, then, pace];
    this.#enter('running');
  }

  /** There all at once: nobody has seen how. */
  put(goal: Stand, mood: KidMood): void {
    [this.#way, this.#goal] = [[], goal];
    const { body } = this;
    [body.x, body.z, body.facing, body.speed] = [goal.x, goal.z, goal.yaw, 0];
    body.remember();
    this.#enter(mood);
  }

  /** Stops right here. */
  stay(mood: KidMood): void {
    this.#way = [];
    this.body.speed = 0;
    this.#enter(mood);
  }

  step(dt: number): void {
    const { body } = this;
    body.remember();
    this.since += dt;
    if (this.mood !== 'running') {
      if (this.mood === 'idle' || this.mood === 'hidden' || this.mood === 'counting')
        this.#face(this.#goal.yaw, dt);
      return;
    }
    const corner = this.#way[this.#at];
    if (!corner) {
      this.stay(this.#then);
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

  #face(yaw: number, dt: number): void {
    const { body } = this;
    body.turnTo(body.x - Math.sin(yaw), body.z - Math.cos(yaw), dt);
  }

  #enter(mood: KidMood): void {
    this.mood = mood;
    this.since = 0;
    this.tell = 0;
  }
}
