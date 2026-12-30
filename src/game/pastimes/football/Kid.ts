import { MathUtils } from 'three';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import { SideStep, type Passer } from '../../entities/Folk/SideStep';

const ACCELERATION = 13;
const TURN_RATE = 9;
/** Farther than this from where they went by themselves, somebody has put them elsewhere. */
const MOVED = 0.02;

/**
 * Somebody on the field: where they are, now and a step ago, and how fast they run. While they are
 * out of a bicycle's way they neither run nor turn as the game would have them; they are back where
 * they were before it goes on for them.
 */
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
  /** Whether they call for the ball, and how far that arm is up, from 0 to 1. */
  calls = false;
  calling = 0;
  /** Counts down while they stand there with their hands on their head. */
  slumping = 0;
  /** How far they are out of the way of a bicycle that rings. */
  readonly aside = new SideStep();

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
    this.slumping = Math.max(this.slumping - dt, 0);
    this.calling = MathUtils.damp(this.calling, this.calls ? 1 : 0, 10, dt);
    this.tilt = MathUtils.damp(this.tilt, this.leaning, 13, dt);
    this.reaching = MathUtils.damp(this.reaching, this.leaning !== 0 ? 1 : 0, 14, dt);
  }

  /** Whether they have just heard a bell. */
  get alarmed(): boolean {
    return this.aside.alarmed;
  }

  /** One step out of somebody's way, or back. */
  makeRoom(dt: number, passer: Passer): void {
    const { aside } = this;
    if (this.awayFrom(aside.atX, aside.atZ) > MOVED) {
      aside.cancel();
      return;
    }
    this.remember();
    aside.step(dt, passer);
    [this.x, this.z, this.speed] = [aside.atX, aside.atZ, aside.speed];
    this.facing = moveTowardsAngle(this.facing, aside.heading, TURN_RATE * dt);
    // Not everybody is asked in every step where they were a step ago.
    if (!aside.active) this.remember();
  }

  awayFrom(x: number, z: number): number {
    return Math.hypot(this.x - x, this.z - z);
  }

  turnTo(x: number, z: number, dt: number): void {
    if (this.aside.active) return;
    this.facing = moveTowardsAngle(this.facing, Math.atan2(this.x - x, this.z - z), TURN_RATE * dt);
  }

  /** Runs towards a spot, at most so fast. Returns how far it still is. */
  runTo(x: number, z: number, fastest: number, dt: number): number {
    const [dx, dz] = [x - this.x, z - this.z];
    const distance = Math.hypot(dx, dz);
    if (this.aside.active) return distance;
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
    if (away >= room || this.aside.active) return;
    const [nx, nz] = away > 1e-6 ? [(this.x - x) / away, (this.z - z) / away] : [1, 0];
    this.x = x + nx * room;
    this.z = z + nz * room;
  }
}
