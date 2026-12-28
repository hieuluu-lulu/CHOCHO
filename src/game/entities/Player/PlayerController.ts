import { MathUtils, Vector3 } from 'three';
import { PLAYER_CONFIG, type PlayerConfig } from '../../../data/playerConfig';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import type { PlayerActions } from '../../input/PlayerActions';
import type { CollisionWorld } from '../../physics/CollisionWorld';

export interface SpawnPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Facing around Y in radians; 0 looks along negative Z. */
  readonly yaw: number;
}

/** While airborne only surfaces this close below the feet's last height count as landed on. */
const LANDING_TOLERANCE = 0.05;
/**
 * Surfaces carry the player across almost the full body width. If the feet were narrower than the
 * body, it could drop into a gap that is too tight to move in.
 */
const SUPPORT_MARGIN = 0.01;
/** Only a ceiling well above the head stops a jump; the body slides past the lip of a wall. */
const HEAD_RADIUS_FACTOR = 0.6;
/** Gap kept below a ceiling, so rounding never counts the head as being inside it. */
const HEAD_CLEARANCE = 0.001;

/**
 * Kinematic character movement: acceleration, jumping, sliding along walls, climbing steps. It is
 * pure simulation with a fixed step and has no knowledge of meshes or devices.
 */
export class PlayerController {
  /** Feet position. */
  readonly position = new Vector3();
  readonly previousPosition = new Vector3();
  readonly velocity = new Vector3();
  readonly #world: CollisionWorld;
  readonly #spawn: SpawnPoint;
  readonly #config: PlayerConfig;
  #facing = 0;
  #previousFacing = 0;
  #grounded = true;
  #coyoteTimer = 0;
  #jumpBufferTimer = 0;
  #resetTimer = 0;
  #swimming = false;
  /** Whether a swim ring holds the player up: it is slow to get anywhere in one. */
  ringed = false;
  /** The pace of somebody who does not want to be noticed: so fast they walk; null at their own. */
  stroll: number | null = null;
  /** And the pace of somebody who runs with their arms full; null at their own. */
  haste: number | null = null;

  constructor(world: CollisionWorld, spawn: SpawnPoint, config: PlayerConfig = PLAYER_CONFIG) {
    this.#world = world;
    this.#spawn = spawn;
    this.#config = config;
    this.respawn();
  }

  get facing(): number {
    return this.#facing;
  }

  get grounded(): boolean {
    return this.#grounded;
  }

  /** Whether the water is too deep to stand in. */
  get swimming(): boolean {
    return this.#swimming;
  }

  /** How high the still water stands over the feet; 0 on land. */
  get depth(): number {
    return this.#world.depthOver(this.position);
  }

  /** In the air over water that is deep enough to jump into. */
  get plunging(): boolean {
    if (this.#grounded || this.#swimming) return false;
    const { x, y, z } = this.position;
    const { radius, swim } = this.#config;
    const water = this.#world.surfaceHeight(x, z);
    // Over the boards of a jetty they come down on those.
    const below = this.#world.groundHeight(x, z, radius - SUPPORT_MARGIN, y + LANDING_TOLERANCE);
    return water - below >= swim.depth && y > water - 0.4;
  }

  get horizontalSpeed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  /** Facing between the last two steps, along the shorter way around. */
  facingAt(alpha: number): number {
    const turn = MathUtils.euclideanModulo(
      this.#facing - this.#previousFacing + Math.PI,
      Math.PI * 2,
    );
    return this.#previousFacing + (turn - Math.PI) * alpha;
  }

  /** Puts the player back to the safe spawn, at rest. */
  respawn(): void {
    const { x, y, z, yaw } = this.#spawn;
    this.position.set(x, y, z);
    this.previousPosition.copy(this.position);
    this.velocity.set(0, 0, 0);
    this.#facing = yaw;
    this.#previousFacing = yaw;
    this.#grounded = true;
    this.#swimming = false;
    this.#coyoteTimer = 0;
    this.#jumpBufferTimer = 0;
  }

  /**
   * Taken along by something else, e.g. a bicycle: for this step the player is simply where that
   * is, on its ground, moving as it does.
   */
  carry(position: Vector3, velocity: Vector3, facing: number): void {
    this.previousPosition.copy(this.position);
    this.#previousFacing = this.#facing;
    this.position.copy(position);
    this.velocity.copy(velocity);
    this.#facing = facing;
    this.#grounded = true;
    this.#swimming = false;
    this.#coyoteTimer = 0;
    this.#jumpBufferTimer = 0;
  }

  /** Counts the reset cooldown down while something else moves the player. */
  wait(dt: number): void {
    this.#resetTimer = Math.max(this.#resetTimer - dt, 0);
  }

  /** Put somewhere at rest, e.g. beside a bicycle they got off. */
  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.previousPosition.copy(position);
    this.velocity.set(0, 0, 0);
    this.#facing = facing;
    this.#previousFacing = facing;
    this.#grounded = true;
    this.#swimming = false;
  }

  /** Turns to face a direction at once, e.g. to throw that way. */
  face(facing: number): void {
    this.#facing = facing;
  }

  /** Let go of all of a sudden while pulling: off they fly, the way they face, and up a little. */
  launch(speed: number, lift: number): void {
    this.velocity.set(-Math.sin(this.#facing) * speed, lift, -Math.cos(this.#facing) * speed);
    this.#grounded = false;
    this.#coyoteTimer = 0;
  }

  /** Player-requested respawn with a cooldown. Returns whether it happened. */
  tryReset(): boolean {
    if (this.#resetTimer > 0) return false;
    this.#resetTimer = this.#config.resetCooldown;
    this.respawn();
    return true;
  }

  /** Advances one step. Movement input is relative to `cameraYaw`. */
  step(dt: number, actions: PlayerActions, cameraYaw: number): void {
    this.previousPosition.copy(this.position);
    this.#previousFacing = this.#facing;
    this.#resetTimer = Math.max(this.#resetTimer - dt, 0);

    this.#steer(dt, actions, cameraYaw);
    this.#updateJump(dt, actions.jumpPressed);
    this.#moveHorizontally(dt);
    this.#moveVertically(dt);
    // The new height may have brought the head level with an overhang.
    this.#leaveSolids();
    const { depth, shallower } = this.#config.swim;
    this.#swimming = this.depth >= (this.#swimming ? depth - shallower : depth);
  }

  #steer(dt: number, { moveX, moveY, sprint }: PlayerActions, cameraYaw: number): void {
    const config = this.#config;
    const sin = Math.sin(cameraYaw);
    const cos = Math.cos(cameraYaw);
    const directionX = moveX * cos - moveY * sin;
    const directionZ = -moveX * sin - moveY * cos;
    const amount = Math.hypot(directionX, directionZ);
    const { swim } = config;
    const swimming = this.#swimming;
    const wading = this.#grounded && this.#world.isMire(this.position) ? config.wadingSpeed : 1;
    const stroke = (sprint ? swim.sprintSpeed : swim.speed) * (this.ringed ? swim.ringed : 1);
    const walk = this.stroll ?? config.walkSpeed;
    const run = this.haste ?? config.sprintSpeed;
    const speed = swimming ? stroke : (sprint ? run : walk) * wading;

    const pace = amount > 0 ? config.acceleration : config.deceleration;
    const rate = swimming ? swim.acceleration : pace;
    const maxChange = rate * (this.#grounded || swimming ? 1 : config.airControl) * dt;
    const changeX = directionX * speed - this.velocity.x;
    const changeZ = directionZ * speed - this.velocity.z;
    const change = Math.hypot(changeX, changeZ);
    const scale = change > maxChange ? maxChange / change : 1;
    this.velocity.x += changeX * scale;
    this.velocity.z += changeZ * scale;

    if (amount > 0) {
      const heading = Math.atan2(-directionX, -directionZ);
      const turnRate = swimming ? swim.turnRate : config.turnRate;
      this.#facing = moveTowardsAngle(this.#facing, heading, turnRate * dt);
    }
  }

  /** Forgets a jump that was asked for and has not happened yet. */
  cancelBufferedJump(): void {
    this.#jumpBufferTimer = 0;
  }

  #updateJump(dt: number, jumpPressed: boolean): void {
    const config = this.#config;
    this.#coyoteTimer = this.#grounded ? config.coyoteTime : this.#coyoteTimer - dt;
    this.#jumpBufferTimer = jumpPressed ? config.jumpBuffer : this.#jumpBufferTimer - dt;
    if (this.#coyoteTimer <= 0 || this.#jumpBufferTimer <= 0) return;
    this.velocity.y = this.#swimming ? config.swim.leap : config.jumpSpeed;
    this.#grounded = false;
    this.#coyoteTimer = 0;
    this.#jumpBufferTimer = 0;
  }

  #moveHorizontally(dt: number): void {
    const { position, velocity } = this;
    const { x, z } = position;
    position.x += velocity.x * dt;
    position.z += velocity.z * dt;
    if (this.#leaveSolids()) return;
    // Wedged into a gap that is too narrow: staying put is always safe.
    position.x = x;
    position.z = z;
    velocity.x = 0;
    velocity.z = 0;
  }

  /** Pushes the body sideways out of anything it overlaps. Returns false if there is no room. */
  #leaveSolids(): boolean {
    const { radius, height, stepHeight } = this.#config;
    const { position, velocity } = this;
    // Low ledges do not block a walking player; #moveVertically lifts the feet onto them.
    const minY = position.y + (this.#grounded ? stepHeight : LANDING_TOLERANCE);
    return this.#world.resolveCircle(position, velocity, radius, minY, position.y + height);
  }

  #moveVertically(dt: number): void {
    const { radius, height, stepHeight, gravity, maxFallSpeed } = this.#config;
    const { position, velocity } = this;
    const wasGrounded = this.#grounded;
    velocity.y = Math.max(velocity.y - gravity * dt, -maxFallSpeed);
    const nextY = position.y + velocity.y * dt;

    if (velocity.y > 0) {
      const ceiling = this.#world.ceilingHeight(
        position.x,
        position.z,
        radius * HEAD_RADIUS_FACTOR,
        position.y + height,
      );
      position.y = Math.min(nextY, ceiling - height - HEAD_CLEARANCE);
      if (position.y < nextY) velocity.y = 0;
      return;
    }

    const reach = wasGrounded ? stepHeight : LANDING_TOLERANCE;
    const ground = this.#world.groundHeight(
      position.x,
      position.z,
      radius - SUPPORT_MARGIN,
      position.y + reach,
    );
    // Walking down a step keeps contact; only a real drop turns into a fall.
    this.#grounded = nextY <= ground || (wasGrounded && position.y - ground <= stepHeight);
    position.y = this.#grounded ? ground : nextY;
    if (this.#grounded) velocity.y = 0;
  }
}
