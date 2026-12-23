import type { PlayerActions } from '../input/PlayerActions';
import type { ProgressSystem } from './ProgressSystem';

/** How much of each it takes: metres walked, radians looked around, seconds sprinted. */
const WALK_DISTANCE = 3;
const LOOK_ANGLE = 0.7;
const SPRINT_TIME = 0.8;

interface Learner {
  readonly horizontalSpeed: number;
  readonly grounded: boolean;
}

/** Notices when a newcomer has tried each of the controls, whatever device they use. */
export class LessonSystem {
  readonly #progress: ProgressSystem;
  #walked = 0;
  #looked = 0;
  #sprinted = 0;

  constructor(progress: ProgressSystem) {
    this.#progress = progress;
  }

  /** One step, with the input that moved the player in it. */
  update(dt: number, actions: PlayerActions, player: Learner): void {
    const progress = this.#progress;
    const { horizontalSpeed } = player;
    const steering = actions.moveX !== 0 || actions.moveY !== 0;
    if (steering) this.#walked += horizontalSpeed * dt;
    this.#looked += Math.abs(actions.lookX) + Math.abs(actions.lookY);
    // Standing against a wall with the key held is not sprinting.
    if (steering && actions.sprint && horizontalSpeed > 1) this.#sprinted += dt;
    if (this.#walked >= WALK_DISTANCE) progress.learn('walk');
    if (this.#looked >= LOOK_ANGLE) progress.learn('look');
    if (this.#sprinted >= SPRINT_TIME) progress.learn('sprint');
    if (actions.jumpPressed && !player.grounded) progress.learn('jump');
  }

  /** The player waved, or interacted with something. */
  greet(): void {
    this.#progress.learn('greet');
  }

  /** Starts over, after the progress was erased. */
  reset(): void {
    this.#walked = 0;
    this.#looked = 0;
    this.#sprinted = 0;
  }
}
