import { MathUtils } from 'three';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import type { Spot } from '../../navigation/Spot';

/** So far behind it stays; it runs so much faster the farther it has fallen behind, up to this. */
const GAP = { rests: 0.32, starts: 0.62 } as const;
const PACE = { per: 2.6, most: 3.9, damping: 7 } as const;
const TURN_RATE = 7;

/** A puppy that trots along behind somebody, and sits down as soon as they stand still. */
export class Tagalong {
  x = 0;
  z = 0;
  facing = 0;
  previousX = 0;
  previousZ = 0;
  previousFacing = 0;
  speed = 0;
  turnSpeed = 0;
  #follows = false;

  /** Whether it sits, and looks up at whoever it belongs to. */
  get sits(): boolean {
    return !this.#follows && this.speed < 0.1;
  }

  /** It is there all at once: nobody has seen how. */
  put({ x, z }: Spot, facing: number): void {
    [this.x, this.z, this.facing] = [x, z, facing];
    [this.previousX, this.previousZ, this.previousFacing] = [x, z, facing];
    [this.speed, this.turnSpeed, this.#follows] = [0, 0, false];
  }

  /** One step after `goal`, or to look at `owner` once it is there. */
  step(dt: number, goal: Spot, owner: Spot): void {
    [this.previousX, this.previousZ, this.previousFacing] = [this.x, this.z, this.facing];
    const [dx, dz] = [goal.x - this.x, goal.z - this.z];
    const away = Math.hypot(dx, dz);
    this.#follows = away > (this.#follows ? GAP.rests : GAP.starts);
    const wanted = this.#follows ? Math.min(away * PACE.per, PACE.most) : 0;
    this.speed = MathUtils.damp(this.speed, wanted, PACE.damping, dt);
    const step = Math.min(this.speed * dt, away);
    if (away > 1e-4) {
      this.x += (dx / away) * step;
      this.z += (dz / away) * step;
    }
    const looks = this.#follows ? goal : owner;
    const yaw = Math.atan2(this.x - looks.x, this.z - looks.z);
    this.facing = moveTowardsAngle(this.facing, yaw, TURN_RATE * dt);
    this.turnSpeed = dt > 0 ? (this.facing - this.previousFacing) / dt : 0;
  }
}
