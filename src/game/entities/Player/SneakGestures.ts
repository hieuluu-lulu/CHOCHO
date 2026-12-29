import { MathUtils } from 'three';
import { hugLoad, tiptoe, wagFinger } from '../Figure/raidPoses';
import type { PlayerPose } from './PlayerAnimator';

/** So long somebody is told off, in seconds. */
const SCOLD_DURATION = 1.9;
const DAMPING = 12;
/** From this speed on, in meters per second, a step on tiptoe is a whole one. */
const FULL_STEP = 1.2;

/** What somebody does in a garden that is not theirs: tiptoe, carry off, and tell others off. */
export class SneakGestures {
  #time = 0;
  #creep = 0;
  #moves = 0;
  #armful = 0;
  #scoldTimer = 0;
  #scold = 0;

  /** Whether somebody is being told off. */
  get scolding(): boolean {
    return this.#scoldTimer > 0;
  }

  startScold(seconds: number = SCOLD_DURATION): void {
    this.#scoldTimer = seconds;
  }

  step(
    dt: number,
    {
      creeping = false,
      armful = false,
      horizontalSpeed,
    }: {
      readonly creeping?: boolean;
      readonly armful?: boolean;
      readonly horizontalSpeed: number;
    },
  ): void {
    this.#time += dt;
    this.#scoldTimer = Math.max(this.#scoldTimer - dt, 0);
    // Whoever runs for it no longer cares who hears them.
    const quiet = creeping && horizontalSpeed < 2.6;
    this.#creep = MathUtils.damp(this.#creep, quiet ? 1 : 0, DAMPING, dt);
    const moves = Math.min(horizontalSpeed / FULL_STEP, 1);
    this.#moves = MathUtils.damp(this.#moves, moves, DAMPING, dt);
    this.#armful = MathUtils.damp(this.#armful, armful ? 1 : 0, DAMPING, dt);
    this.#scold = MathUtils.damp(this.#scold, this.#scoldTimer > 0 ? 1 : 0, 16, dt);
  }

  /** Lays it over a pose; `stride` is how far the legs have swung. */
  pose(pose: PlayerPose, stride: number): void {
    if (this.#creep > 1e-3) tiptoe(pose, stride, this.#moves, this.#creep);
    if (this.#armful > 1e-3) hugLoad(pose, this.#armful);
    if (this.#scold > 1e-3) wagFinger(pose, this.#time, this.#scold);
  }
}
