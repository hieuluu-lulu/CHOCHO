import { MathUtils } from 'three';
import { BALL, FOOTBALL_CONFIG, GOAL } from '../../../data/football';
import type { Spot } from '../../navigation/Spot';
import type { Ball } from './Ball';
import type { GoalFrame } from './GoalFrame';
import { Kid } from './Kid';

const CONFIG = FOOTBALL_CONFIG.keeper;
const HALF = GOAL.width / 2;
/** Higher than this nobody of their size reaches. */
const REACH_UP = 1.85;
/** A ball that comes faster than this is a shot. */
const SHOT = 4.2;

/**
 * Whoever stands in a goal: follows the ball along the line, sees a shot coming after a moment and
 * throws themselves after it. Holds a tame ball, and punches away a hard one.
 */
export class Keeper {
  readonly kid: Kid;
  readonly goal: GoalFrame;
  readonly #random: () => number;
  /** A shot on its way: how long until they have seen it, and where it will come. */
  #shot: { wait: number; x: number } | null = null;
  /** Seconds until they may touch the ball again. */
  #rest = 0;

  constructor(goal: GoalFrame, random: () => number) {
    this.goal = goal;
    this.#random = random;
    this.kid = new Kid(goal.x, this.#lineZ, goal.out === 1 ? 0 : Math.PI);
  }

  /** Where they stand, in front of the line. */
  get #lineZ(): number {
    return this.goal.z - this.goal.out * CONFIG.ahead;
  }

  get place(): Spot {
    return { x: this.goal.x, z: this.#lineZ };
  }

  home(): void {
    this.kid.x = this.goal.x;
    this.kid.z = this.#lineZ;
    this.kid.facing = this.goal.out === 1 ? 0 : Math.PI;
    this.kid.speed = 0;
    this.kid.leaning = 0;
    this.kid.remember();
    this.#shot = null;
    this.#rest = 0;
  }

  /** One step. `loose` is whether nobody has the ball. */
  update(dt: number, ball: Ball, loose: boolean): void {
    const { kid, goal } = this;
    const { position, velocity } = ball;
    this.#rest = Math.max(this.#rest - dt, 0);
    kid.leaning = 0;
    const towards = velocity.z * goal.out;
    const away = (this.#lineZ - position.z) * goal.out;
    if (loose && towards > SHOT && away > 0 && this.#rest <= 0) {
      const time = away / towards;
      const x = position.x + velocity.x * time;
      if (Math.abs(x - goal.x) < HALF + 0.7 && time < 1.5) {
        this.#meet(dt, x, time);
        return;
      }
    }
    this.#shot = null;
    const slow = loose && ball.speed < 3 && position.y < 0.6;
    if (slow && away > -0.4 && away < 2 && Math.abs(position.x - goal.x) < HALF + 0.4) {
      // It lies in front of the goal: out, and get it.
      kid.runTo(position.x, position.z, CONFIG.walk * 1.3, dt);
      return;
    }
    const { farthest, follow } = CONFIG;
    const x = goal.x + MathUtils.clamp((position.x - goal.x) * follow, -farthest, farthest);
    kid.runTo(x, this.#lineZ, CONFIG.walk, dt);
    kid.turnTo(position.x, position.z, dt * 1.5);
  }

  /** After a shot, once it has been seen. */
  #meet(dt: number, x: number, time: number): void {
    const { kid, goal } = this;
    const [least, most] = CONFIG.reaction;
    this.#shot ??= {
      wait: MathUtils.lerp(least, most, this.#random()),
      x: (this.#random() - 0.5) * 0.3,
    };
    this.#shot.wait -= dt;
    kid.turnTo(kid.x, kid.z - goal.out, dt * 1.5);
    kid.speed = 0;
    if (this.#shot.wait > 0) return;
    const to = MathUtils.clamp(x + this.#shot.x, goal.x - HALF + 0.3, goal.x + HALF - 0.3);
    const left = to - kid.x;
    kid.x += MathUtils.clamp(left, -CONFIG.dive * dt, CONFIG.dive * dt);
    if (Math.abs(left) > 0.3 && time < 0.5) kid.leaning = Math.sign(left);
  }

  /** Whether they can get a hand to the ball where it is now. */
  reaches({ position }: Ball): boolean {
    const { kid } = this;
    return (
      this.#rest <= 0 &&
      position.y < REACH_UP &&
      Math.abs(position.x - kid.x) < CONFIG.reach + BALL.radius * 0.5 &&
      Math.abs(position.z - kid.z) < BALL.radius + 0.24
    );
  }

  /** Punches the ball back into the field, away from the middle of the goal. */
  punch(ball: Ball): void {
    const side = Math.sign(ball.position.x - this.goal.x) || 1;
    const hard = 3.2 + this.#random() * 2.4;
    ball.kick(side * (2 + this.#random() * 2), 1.6 + this.#random() * 1.6, -this.goal.out * hard);
    this.#rest = 0.5;
  }

  /** Holds the ball in front of the chest. */
  carry(ball: Ball): void {
    const { kid } = this;
    const [ahead, aside] = [-Math.sin(kid.facing) * 0.36, -Math.cos(kid.facing) * 0.36];
    ball.put(kid.x + ahead, kid.z + aside, 0.72);
  }

  /** Throws it out to a spot in the field. */
  throwTo(ball: Ball, x: number, z: number): void {
    const { kid } = this;
    const [dx, dz] = [x - kid.x, z - kid.z];
    const distance = Math.max(Math.hypot(dx, dz), 0.1);
    const speed = Math.min(CONFIG.throws, 3 + distance * 0.75);
    ball.kick((dx / distance) * speed, 3, (dz / distance) * speed);
    kid.kicking = 0.36;
    this.#rest = 0.8;
  }
}
