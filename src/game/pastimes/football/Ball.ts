import { Vector3 } from 'three';
import { BALL } from '../../../data/football';
import type { GoalFrame, GoalTouch } from './GoalFrame';

/** Where an animal is that the ball has to leave alone. */
export interface Bystander {
  readonly x: number;
  readonly z: number;
  /** Whoever flies past overhead is not in its way. */
  readonly y?: number;
}

/** So far above the ball an animal is out of its reach. */
const OVERHEAD = 3;

/** So many steps are made of one, so that a hard shot does not pass through a post. */
const SUBSTEPS = 3;
/** Slower than this it does not bounce any more. */
const DEAD = 1.1;

/** The football: rolls, bounces, and is stopped by the goals. It never touches an animal. */
export class Ball {
  /** Its middle. */
  readonly position = new Vector3(0, BALL.radius, 0);
  readonly previousPosition = new Vector3(0, BALL.radius, 0);
  readonly velocity = new Vector3();
  readonly #goals: readonly GoalFrame[];
  readonly #animals: readonly Bystander[];
  readonly #before = new Vector3();

  constructor(goals: readonly GoalFrame[], animals: readonly Bystander[]) {
    this.#goals = goals;
    this.#animals = animals;
  }

  get speed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  /** Whether it lies or rolls, and does not fly. */
  get grounded(): boolean {
    return this.position.y < BALL.radius + 0.12;
  }

  remember(): void {
    this.previousPosition.copy(this.position);
  }

  /** Puts it down somewhere, at rest. */
  put(x: number, z: number, y: number = BALL.radius): void {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
  }

  kick(x: number, y: number, z: number): void {
    this.velocity.set(x, y, z);
  }

  /** One step on its own. Returns what of a goal it met. */
  update(dt: number): GoalTouch {
    const { position, velocity } = this;
    const step = dt / SUBSTEPS;
    let met: GoalTouch = null;
    for (let index = 0; index < SUBSTEPS; index += 1) {
      this.#before.copy(position);
      velocity.y -= BALL.gravity * step;
      position.addScaledVector(velocity, step);
      if (position.y < BALL.radius) {
        position.y = BALL.radius;
        velocity.y = velocity.y < -DEAD ? -velocity.y * BALL.bounce : 0;
      }
      for (const goal of this.#goals) met = goal.stop(this.#before, position, velocity) ?? met;
    }
    if (this.grounded) this.#slow(dt);
    this.#spare();
    return met;
  }

  #slow(dt: number): void {
    const { velocity, speed } = this;
    if (speed < 1e-3) return;
    const left = Math.max(speed * (1 - BALL.drag * dt) - BALL.roll * dt, 0) / speed;
    velocity.x *= left;
    velocity.z *= left;
  }

  /** Before it reaches an animal it has run out of breath, and rolls aside. */
  #spare(): void {
    const { position, velocity } = this;
    for (const { x, z, y = 0 } of this.#animals) {
      if (y - position.y > OVERHEAD) continue;
      const [dx, dz] = [position.x - x, position.z - z];
      const away = Math.hypot(dx, dz);
      if (away >= BALL.animals || away < 1e-6) continue;
      const [nx, nz] = [dx / away, dz / away];
      position.x = x + nx * BALL.animals;
      position.z = z + nz * BALL.animals;
      const into = velocity.x * nx + velocity.z * nz;
      if (into >= 0) continue;
      velocity.x = (velocity.x - nx * into) * 0.3;
      velocity.z = (velocity.z - nz * into) * 0.3;
    }
  }
}
