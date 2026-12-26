import { MathUtils, Vector3 } from 'three';
import { DOG_AI_CONFIG, type DogProfile } from '../../../data/dogs';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';

/** Up to this heading error a dog keeps its full speed… */
const FULL_SPEED_TURN = 0.3;
/** …and beyond this one it slows to a crawl, which lets it turn on the spot. */
const SLOW_TURN = 1.6;
const SLOW_TURN_SPEED = 0.15;
/** Furthest another body pushes a dog aside in one step: less than half the thinnest wall. */
const MAX_NUDGE = 0.1;
/** Told to be this much farther on, it does not run there: it is there. */
const LEAP = 3;

/** What of a dog its body needs; every profile has it. */
export type DogFrame = Pick<DogProfile, 'radius' | 'height' | 'acceleration' | 'turnRate'>;

/** Where a dog is and how it moves, as another window tells it. */
export interface DogStance {
  readonly x: number;
  readonly z: number;
  readonly facing: number;
  readonly speed: number;
  readonly turnSpeed: number;
}

/**
 * Kinematic body of a dog. A dog of the village keeps to the bare land and climbs nothing that
 * stands there; one that is told how high it may `climb` also goes up steps, and into houses. It
 * always moves the way it faces, turns at a limited rate and changes speed with a limited
 * acceleration, so it neither teleports nor spins. Solids push it out like the player. Pure
 * simulation with a fixed step.
 */
export class DogBody {
  /** Spot on the ground between the paws. */
  readonly position = new Vector3();
  readonly previousPosition = new Vector3();
  readonly #velocity = new Vector3();
  readonly #world: CollisionWorld;
  readonly #profile: DogFrame;
  readonly #climb: number | null;
  #facing: number;
  #previousFacing: number;
  #speed = 0;
  #turnSpeed = 0;

  constructor(
    world: CollisionWorld,
    profile: DogFrame,
    x: number,
    z: number,
    facing: number,
    climb: number | null = null,
  ) {
    this.#world = world;
    this.#profile = profile;
    this.#climb = climb;
    this.position.set(x, world.terrainHeight(x, z), z);
    this.previousPosition.copy(this.position);
    this.#facing = facing;
    this.#previousFacing = facing;
  }

  /** Heading around Y in radians; 0 looks along negative Z. */
  get facing(): number {
    return this.#facing;
  }

  /** Forward speed in m/s. */
  get speed(): number {
    return this.#speed;
  }

  /** Change of facing in rad/s; positive turns left. */
  get turnSpeed(): number {
    return this.#turnSpeed;
  }

  /** Facing between the last two steps, along the shorter way around. */
  facingAt(alpha: number): number {
    const turn = MathUtils.euclideanModulo(
      this.#facing - this.#previousFacing + Math.PI,
      Math.PI * 2,
    );
    return this.#previousFacing + (turn - Math.PI) * alpha;
  }

  /** Bearing of a spot against the facing, in radians; positive is to the left. */
  bearingTo(x: number, z: number): number {
    const heading = Math.atan2(this.position.x - x, this.position.z - z);
    return MathUtils.euclideanModulo(heading - this.#facing + Math.PI, Math.PI * 2) - Math.PI;
  }

  /**
   * One step towards a spot at up to `maxSpeed`. With a `standOff` the dog brakes in time to come
   * to rest that far from the spot; `leadSpeed` is how fast the spot itself moves away. Without
   * one it runs through.
   */
  moveTowards(
    dt: number,
    x: number,
    z: number,
    maxSpeed: number,
    standOff: number | null = null,
    leadSpeed = 0,
  ): void {
    const distance = Math.hypot(x - this.position.x, z - this.position.z);
    if (distance < 1e-4) {
      this.halt(dt);
      return;
    }
    const heading = Math.atan2(this.position.x - x, this.position.z - z);
    const error = Math.abs(this.bearingTo(x, z));
    const turning = MathUtils.clamp(
      (error - FULL_SPEED_TURN) / (SLOW_TURN - FULL_SPEED_TURN),
      0,
      1,
    );
    let speed = maxSpeed * MathUtils.lerp(1, SLOW_TURN_SPEED, turning);
    if (standOff !== null) {
      const room = Math.max(distance - standOff, 0);
      speed = Math.min(speed, leadSpeed + Math.sqrt(2 * this.#profile.acceleration * room));
    }
    this.#step(dt, heading, speed);
  }

  /** One step of standing on the spot while turning to look at another. */
  turnTowards(dt: number, x: number, z: number): void {
    const far = Math.hypot(x - this.position.x, z - this.position.z) > 1e-4;
    this.#step(dt, far ? Math.atan2(this.position.x - x, this.position.z - z) : null, 0);
  }

  /** One step of coming to rest. */
  halt(dt: number): void {
    this.#step(dt, null, 0);
  }

  /** One step of being taken along: through the air, or by whatever it sits in. */
  glideTo({ x, y, z }: Point3, facing: number, speed = 0): void {
    this.previousPosition.copy(this.position);
    this.#previousFacing = this.#facing;
    this.position.set(x, y, z);
    this.#facing = facing;
    this.#speed = speed;
    this.#turnSpeed = 0;
  }

  /** Put somewhere else at once. */
  placeAt(spot: Point3, facing: number): void {
    this.glideTo(spot, facing);
    this.previousPosition.copy(this.position);
    this.#previousFacing = facing;
  }

  /** One step of going where another window has it. */
  follow({ x, z, facing, speed, turnSpeed }: DogStance): void {
    this.previousPosition.copy(this.position);
    this.#previousFacing = this.#facing;
    const leaps = Math.hypot(x - this.position.x, z - this.position.z) > LEAP;
    this.position.set(x, this.#world.terrainHeight(x, z), z);
    this.#facing = facing;
    this.#speed = speed;
    this.#turnSpeed = turnSpeed;
    if (!leaps) return;
    this.previousPosition.copy(this.position);
    this.#previousFacing = facing;
  }

  /**
   * Moved aside by another body, a little per step so that it cannot be shoved through a wall.
   * Stays where it is if there is no room.
   */
  nudge(offsetX: number, offsetZ: number): void {
    const { x, y, z } = this.position;
    const scale = Math.min(MAX_NUDGE / Math.max(Math.hypot(offsetX, offsetZ), 1e-6), 1);
    this.position.x += offsetX * scale;
    this.position.z += offsetZ * scale;
    this.#velocity.set(0, 0, 0);
    if (this.#leaveSolids()) this.#standOnGround();
    else this.position.set(x, y, z);
  }

  #step(dt: number, heading: number | null, wantedSpeed: number): void {
    const { acceleration, turnRate } = this.#profile;
    const wading = this.#world.isMire(this.position) ? DOG_AI_CONFIG.wadingSpeed : 1;
    const targetSpeed = wantedSpeed * wading;
    this.previousPosition.copy(this.position);
    this.#previousFacing = this.#facing;

    if (heading !== null) this.#facing = moveTowardsAngle(this.#facing, heading, turnRate * dt);
    this.#turnSpeed = (this.#facing - this.#previousFacing) / dt;
    const change = MathUtils.clamp(
      targetSpeed - this.#speed,
      -acceleration * dt,
      acceleration * dt,
    );
    this.#speed += change;
    if (this.#speed === 0) return;

    const directionX = -Math.sin(this.#facing);
    const directionZ = -Math.cos(this.#facing);
    const { x, y, z } = this.position;
    this.#velocity.set(directionX * this.#speed, 0, directionZ * this.#speed);
    this.position.x += this.#velocity.x * dt;
    this.position.z += this.#velocity.z * dt;
    if (this.#leaveSolids()) {
      // What a wall took away is gone; the rest still points the way the dog faces.
      const kept = this.#velocity.x * directionX + this.#velocity.z * directionZ;
      this.#speed = MathUtils.clamp(kept, 0, this.#speed);
      this.#standOnGround();
    } else {
      // Wedged into a gap that is too narrow: staying put is always safe.
      this.position.set(x, y, z);
      this.#speed = 0;
    }
  }

  #standOnGround(): void {
    const { x, y, z } = this.position;
    this.position.y =
      this.#climb === null
        ? this.#world.terrainHeight(x, z)
        : this.#world.groundHeight(x, z, this.#profile.radius, y + this.#climb);
  }

  /** Pushes the body out of anything it overlaps. Returns false if there is no room. */
  #leaveSolids(): boolean {
    const { radius, height } = this.#profile;
    const { y } = this.position;
    return this.#world.resolveCircle(
      this.position,
      this.#velocity,
      radius,
      y + (this.#climb ?? DOG_AI_CONFIG.stepHeight),
      y + height,
    );
  }
}
