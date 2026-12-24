import type { Vector3 } from 'three';
import { BALL, GOAL } from '../../../data/football';

/** What a goal did to the ball in a step. */
export type GoalTouch = 'post' | 'net' | null;

const HALF = GOAL.width / 2;
/** The net hangs from the bar to a pole on the ground behind it. */
const BAR = GOAL.height - 0.06;
const SPAN = Math.hypot(BAR, GOAL.depth);
/** Turned outwards, away from whoever stands in the goal. */
const NET = { up: GOAL.depth / SPAN, back: BAR / SPAN } as const;
/** What a net leaves of the speed of a ball: next to nothing. */
const SLACK = 0.22;

/**
 * One goal as the ball meets it: two posts, a bar, and a net that lets nothing through from either
 * side. `out` is the way out of the field behind it, along Z: 1 or -1.
 */
export class GoalFrame {
  readonly x: number;
  readonly z: number;
  readonly out: 1 | -1;

  constructor(x: number, z: number, out: 1 | -1) {
    [this.x, this.z, this.out] = [x, z, out];
  }

  /** How far behind the line something is; negative on the field. */
  behind(z: number): number {
    return (z - this.z) * this.out;
  }

  /** Whether a ball at a spot has crossed the line, all of it, and is in front of the net. */
  holds({ x, y, z }: Vector3): boolean {
    const behind = this.behind(z);
    return (
      behind > BALL.radius && this.#netAt(y, behind) < 0 && Math.abs(x - this.x) < HALF && y < BAR
    );
  }

  /** Distance to the net above and behind, from below: negative inside the goal. */
  #netAt(y: number, behind: number): number {
    return (y - BAR) * NET.up + behind * NET.back;
  }

  /**
   * Lets a ball that came from `before` bounce off the posts and the bar and be caught by the net.
   * Both its place and its velocity are changed.
   */
  stop(before: Vector3, ball: Vector3, velocity: Vector3): GoalTouch {
    const reach = BALL.radius + GOAL.post;
    const behind = this.behind(ball.z);
    if (behind < -reach || behind > GOAL.depth + BALL.radius + 0.05) return null;
    if (Math.abs(ball.x - this.x) > HALF + reach) return null;

    for (const side of [-1, 1]) {
      const [dx, dz] = [ball.x - this.x - side * HALF, ball.z - this.z];
      const away = Math.hypot(dx, dz);
      if (away >= reach || ball.y > GOAL.height + BALL.radius) continue;
      const [nx, nz] = away > 1e-6 ? [dx / away, dz / away] : [-side, 0];
      ball.x += nx * (reach - away);
      ball.z += nz * (reach - away);
      const into = velocity.x * nx + velocity.z * nz;
      if (into >= 0) return null;
      velocity.x -= nx * into * (1 + BALL.ring);
      velocity.z -= nz * into * (1 + BALL.ring);
      return 'post';
    }

    if (Math.abs(ball.x - this.x) < HALF) {
      const [dy, dz] = [ball.y - BAR, ball.z - this.z];
      const away = Math.hypot(dy, dz);
      if (away < reach) {
        const [ny, nz] = away > 1e-6 ? [dy / away, dz / away] : [0, -this.out];
        ball.y += ny * (reach - away);
        ball.z += nz * (reach - away);
        const into = velocity.y * ny + velocity.z * nz;
        if (into >= 0) return null;
        velocity.y -= ny * into * (1 + BALL.ring);
        velocity.z -= nz * into * (1 + BALL.ring);
        return 'post';
      }
    }
    return this.#catch(before, ball, velocity) ? 'net' : null;
  }

  /** The net, from whichever side the ball came. */
  #catch(before: Vector3, ball: Vector3, velocity: Vector3): boolean {
    const behind = this.behind(ball.z);
    if (behind <= 0) return false;
    const { radius } = BALL;
    const was = {
      net: this.#netAt(before.y, this.behind(before.z)),
      aside: Math.abs(before.x - this.x) - HALF,
    };
    const inside = was.net < 0 && was.aside < 0;
    const net = this.#netAt(ball.y, behind);
    const aside = Math.abs(ball.x - this.x) - HALF;
    let caught = false;
    if (inside) {
      if (net > -radius) {
        // Pushed back down the slope of the net, where it comes to rest.
        const back = Math.min(net + radius, 0.6);
        ball.y -= NET.up * back;
        ball.z -= NET.back * back * this.out;
        const into = velocity.y * NET.up + velocity.z * this.out * NET.back;
        if (into > 0) {
          velocity.y -= NET.up * into;
          velocity.z -= NET.back * into * this.out;
          velocity.multiplyScalar(SLACK);
          caught = true;
        }
      }
      if (aside > -radius) {
        const side = Math.sign(ball.x - this.x);
        ball.x = this.x + side * (HALF - radius);
        if (velocity.x * side > 0) {
          velocity.multiplyScalar(SLACK);
          velocity.x *= -0.4;
          caught = true;
        }
      }
      ball.y = Math.max(ball.y, radius);
      return caught;
    }
    if (net >= radius || aside >= radius) return false;
    // From outside: off whichever face it is nearer to.
    if (was.aside >= 0) {
      const side = Math.sign(ball.x - this.x);
      ball.x = this.x + side * (HALF + radius);
      if (velocity.x * side < 0) {
        velocity.x *= -SLACK;
        velocity.z *= 0.6;
        caught = true;
      }
      return caught;
    }
    ball.z += (radius - net) * NET.back * this.out;
    ball.y += (radius - net) * NET.up;
    const into = velocity.y * NET.up + velocity.z * this.out * NET.back;
    if (into < 0) {
      velocity.y -= NET.up * into * (1 + SLACK);
      velocity.z -= NET.back * into * (1 + SLACK) * this.out;
      caught = true;
    }
    return caught;
  }
}
