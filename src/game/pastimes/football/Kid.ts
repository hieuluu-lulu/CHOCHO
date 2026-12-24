import { MathUtils } from 'three';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';

const ACCELERATION = 13;
const TURN_RATE = 9;

/** Somebody on the field: where they are, now and a step ago, and how fast they run. */
export class Kid {
  x: number;
  z: number;
  previousX: number;
  previousZ: number;
  facing: number;
  previousFacing: number;
  speed = 0;
  /** Counts down while they kick, throw themselves, or are beside themselves with joy. */
  kicking = 0;
  /** How far a dive has tipped them, to the right for positive, and what it tends to. */
  tilt = 0;
  leaning = 0;
  cheering = 0;
  /** How far the arms are held up, 0 to 1. */
  reaching = 0;

  constructor(x: number, z: number, facing: number) {
    [this.x, this.z, this.facing] = [x, z, facing];
    [this.previousX, this.previousZ, this.previousFacing] = [x, z, facing];
  }

  remember(): void {
    this.previousX = this.x;
    this.previousZ = this.z;
    this.previousFacing = this.facing;
  }

  /** Time passes for whatever they were doing. */
  settle(dt: number): void {
    this.kicking = Math.max(this.kicking - dt, 0);
    this.cheering = Math.max(this.cheering - dt, 0);
    this.tilt = MathUtils.damp(this.tilt, this.leaning, 13, dt);
    this.reaching = MathUtils.damp(this.reaching, this.leaning !== 0 ? 1 : 0, 14, dt);
  }

  awayFrom(x: number, z: number): number {
    return Math.hypot(this.x - x, this.z - z);
  }

  turnTo(x: number, z: number, dt: number): void {
    this.facing = moveTowardsAngle(this.facing, Math.atan2(this.x - x, this.z - z), TURN_RATE * dt);
  }

  /** Runs towards a spot, at most so fast. Returns how far it still is. */
  runTo(x: number, z: number, fastest: number, dt: number): number {
    const [dx, dz] = [x - this.x, z - this.z];
    const distance = Math.hypot(dx, dz);
    // They slow down before they get there.
    const wanted = Math.min(fastest, distance * 5);
    this.speed += MathUtils.clamp(wanted - this.speed, -ACCELERATION * dt * 1.6, ACCELERATION * dt);
    if (distance < 0.04) {
      this.speed = 0;
      return 0;
    }
    const step = Math.min(this.speed * dt, distance);
    this.x += (dx / distance) * step;
    this.z += (dz / distance) * step;
    if (this.speed > 0.4) this.turnTo(x, z, dt);
    return distance - step;
  }

  /** Steps back until they are at least so far from somebody. */
  giveRoom(x: number, z: number, room: number): void {
    const away = this.awayFrom(x, z);
    if (away >= room) return;
    const [nx, nz] = away > 1e-6 ? [(this.x - x) / away, (this.z - z) / away] : [1, 0];
    this.x = x + nx * room;
    this.z = z + nz * room;
  }
}
