import type { PlayerActions } from '../input/PlayerActions';
import type { ProgressSystem } from './ProgressSystem';

/** How much of each it takes: metres walked, ridden or swum, radians looked around, seconds sprinted. */
const WALK_DISTANCE = 3;
const RIDE_DISTANCE = 6;
const LOOK_ANGLE = 0.7;
const SPRINT_TIME = 0.8;
const SWIM_DISTANCE = 8;
/** Falling into the sea this fast is a jump from the jetty: whoever leaps up in the water is slower. */
const PLUNGE_SPEED = 4.6;

interface Learner {
  readonly horizontalSpeed: number;
  readonly grounded: boolean;
  readonly swimming: boolean;
  /** In the air over deep water. */
  readonly plunging: boolean;
  readonly velocity: { readonly y: number };
}

/** Notices when a newcomer has tried each of the controls, whatever device they use. */
export class LessonSystem {
  readonly #progress: ProgressSystem;
  #walked = 0;
  #looked = 0;
  #sprinted = 0;
  #swum = 0;
  /** How fast they were falling towards the sea a step ago; 0 when they were not. */
  #falling = 0;

  constructor(progress: ProgressSystem) {
    this.#progress = progress;
  }

  /** One step, with the input that moved the player in it. */
  update(dt: number, actions: PlayerActions, player: Learner): void {
    const progress = this.#progress;
    const { horizontalSpeed, swimming } = player;
    const steering = actions.moveX !== 0 || actions.moveY !== 0;
    if (steering) this.#walked += horizontalSpeed * dt;
    this.#looked += Math.abs(actions.lookX) + Math.abs(actions.lookY);
    // Standing against a wall with the key held is not sprinting.
    if (steering && actions.sprint && horizontalSpeed > 1) this.#sprinted += dt;
    if (this.#walked >= WALK_DISTANCE) progress.learn('walk');
    if (this.#looked >= LOOK_ANGLE) progress.learn('look');
    if (this.#sprinted >= SPRINT_TIME) progress.learn('sprint');
    if (actions.jumpPressed && !player.grounded) progress.learn('jump');
    if (swimming && this.#falling >= PLUNGE_SPEED) progress.learn('jump-in');
    this.#falling = player.plunging ? -player.velocity.y : 0;
    if (swimming) this.#swum += horizontalSpeed * dt;
    if (this.#swum >= SWIM_DISTANCE) progress.learn('swim');
  }

  /** The player waved, or interacted with something. */
  greet(): void {
    this.#progress.learn('greet');
  }

  /** The player has ridden this far since they got onto the bicycle. */
  ride(distance: number): void {
    if (distance >= RIDE_DISTANCE) this.#progress.learn('ride');
  }

  /**
   * The player threw a sandal, rang a dog into action, got away from one with a sandal, or took a
   * picture with somebody else on it.
   */
  did(deed: 'throw' | 'ring' | 'lure' | 'group-photo'): void {
    this.#progress.learn(deed);
  }

  /** Starts over, after the progress was erased. */
  reset(): void {
    this.#walked = 0;
    this.#looked = 0;
    this.#sprinted = 0;
    this.#swum = 0;
    this.#falling = 0;
  }
}
