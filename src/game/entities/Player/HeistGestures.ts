import { MathUtils } from 'three';
import {
  crawl,
  dangleFish,
  hugSandals,
  peerOver,
  TAKE_TIME,
  TAKEN,
  takePair,
  WAVE_TIME,
  WHISTLE_TIME,
  whistleOut,
} from '../Figure/heistPoses';
import type { PlayerPose } from './PlayerAnimator';

/** What somebody is at in a round of lấy lại dép, by where they are. */
export interface HeistActing {
  /** At the gate with the fish; and on the bricks, from where one sees over the hedge. */
  readonly lures: boolean;
  readonly watches: boolean;
  /** How low they have to go, from 0 to 1: all the way in the hole of the hedge. */
  readonly crawls: number;
  /** Whether they have sandals in their arms. */
  readonly laden: boolean;
}

const DAMPING = 11;
/** Whoever is faster than this, in meters per second, does not look out for anything. */
const STILL = 0.5;
const FULL_STEP = 1.2;
/** What was taken is theirs until the game has said so: for so much longer than it takes. */
const HELD = 1.4;

/** What somebody does with their whole body to get the sandals back. */
export class HeistGestures {
  #time = 0;
  #sinceWave = Infinity;
  #sinceWhistle = Infinity;
  #sinceTake = Infinity;
  #lures = 0;
  #watches = 0;
  #crawls = 0;
  #laden = 0;
  #moves = 0;
  #whistle = 0;

  startWave(): void {
    this.#sinceWave = 0;
  }

  startWhistle(): void {
    this.#sinceWhistle = 0;
  }

  startTake(): void {
    this.#sinceTake = 0;
  }

  /** Whether two fingers are in the mouth. */
  get whistling(): boolean {
    return this.#sinceWhistle < WHISTLE_TIME;
  }

  /** Whether the hands are at a pair, or have just got hold of it. */
  get taking(): boolean {
    return this.#sinceTake > TAKEN[0] * TAKE_TIME && this.#sinceTake < TAKE_TIME * HELD;
  }

  /** What of it shows in the face; null for nothing. */
  get deed(): 'whistle' | 'lure' | 'stoop' | 'watch' | null {
    if (this.whistling) return 'whistle';
    if (this.#sinceTake < TAKE_TIME) return 'stoop';
    if (this.#lures > 0.5) return 'lure';
    return this.#watches > 0.5 ? 'watch' : null;
  }

  step(dt: number, acting: HeistActing | null, speed: number): void {
    this.#time += dt;
    this.#sinceWave += dt;
    this.#sinceWhistle += dt;
    this.#sinceTake += dt;
    const { lures = false, watches = false, crawls = 0, laden = false } = acting ?? {};
    const to = (from: number, goal: number, damping = DAMPING): number =>
      MathUtils.damp(from, goal, damping, dt);
    this.#lures = to(this.#lures, lures && speed < STILL * 4 ? 1 : 0);
    this.#watches = to(this.#watches, watches && speed < STILL ? 1 : 0, 8);
    this.#crawls = to(this.#crawls, crawls, 14);
    this.#laden = to(this.#laden, laden ? 1 : 0);
    this.#moves = to(this.#moves, Math.min(speed / FULL_STEP, 1));
    this.#whistle = to(this.#whistle, this.whistling ? 1 : 0, 16);
  }

  /** Lays it over a pose; `stride` is how far the legs have swung. */
  pose(pose: PlayerPose, stride: number): void {
    if (this.#laden > 1e-3) hugSandals(pose, this.#laden);
    if (this.#crawls > 1e-3) crawl(pose, stride, this.#moves, this.#crawls);
    if (this.#watches > 1e-3) peerOver(pose, this.#time, this.#watches);
    if (this.#lures > 1e-3)
      dangleFish(pose, this.#time, Math.min(this.#sinceWave / WAVE_TIME, 1), this.#lures);
    if (this.#whistle > 1e-3)
      whistleOut(pose, Math.min(this.#sinceWhistle / WHISTLE_TIME, 1), this.#whistle);
    if (this.#sinceTake < TAKE_TIME) takePair(pose, this.#sinceTake / TAKE_TIME, 1);
  }
}
