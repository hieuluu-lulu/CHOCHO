import { Vector3 } from 'three';
import type { MatchSide } from '../../../../shared/footballMatch';
import { FOOTBALL_CONFIG as CONFIG } from '../../../data/football';
import type { Point3 } from '../../physics/CollisionWorld';
import type { Mate } from './kicks';

export type BallWish = 'kick' | 'pass';

/** One of the people who play: where they are, as far as the ball has to know it. */
export class Fielder implements Mate {
  readonly who: number;
  side: MatchSide;
  /** Feet position. */
  readonly position = new Vector3();
  facing = 0;
  speed = 0;
  /**
   * Whether they play in another window. Then that one says when they have got to the ball, for only
   * there it is known in time; who takes it off whom is still decided here.
   */
  readonly distant: boolean;
  /** Seconds until they may have the ball again that they have kicked or lost. */
  rest = 0;
  /** How long they have been pressing whoever has the ball. */
  pressed = 0;
  /** What was asked for a moment ago, and for how long that still counts. */
  wish: BallWish = 'kick';
  wished = 0;

  constructor(who: number, side: MatchSide, distant = false) {
    this.who = who;
    this.side = side;
    this.distant = distant;
  }

  get x(): number {
    return this.position.x;
  }

  get z(): number {
    return this.position.z;
  }

  see({ x, y, z }: Point3, facing: number, speed: number): void {
    this.position.set(x, y, z);
    this.facing = facing;
    this.speed = speed;
  }

  want(wish: BallWish): void {
    this.wish = wish;
    this.wished = CONFIG.buffer;
  }

  settle(dt: number): void {
    this.rest = Math.max(this.rest - dt, 0);
    this.wished = Math.max(this.wished - dt, 0);
  }
}
