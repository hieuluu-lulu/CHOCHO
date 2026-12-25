import { MathUtils, Vector3 } from 'three';
import { BICYCLE_CONFIG as CONFIG } from '../../../data/bicycle';
import { PLAYER_CONFIG } from '../../../data/playerConfig';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import type { PlayerActions } from '../../input/PlayerActions';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { LEFT, RIGHT, spotBeside } from './spotBeside';

/** Where a bicycle stands until somebody takes it. */
export interface BicyclePlacement {
  readonly x: number;
  readonly z: number;
  /** Facing around Y in radians; 0 looks along negative Z. */
  readonly yaw: number;
  /** The floor it is put on, where that is not the earth itself, as on the boards of a wharf. */
  readonly y?: number;
}

const { radius: RADIUS, height: HEIGHT, stepHeight: STEP_HEIGHT } = PLAYER_CONFIG;
/** As on foot: almost the full width carries, so that it cannot drop into a gap. */
const SUPPORT_RADIUS = RADIUS - 0.01;
const LEAN_DAMPING = 7;
const PITCH_DAMPING = 10;

/**
 * A bicycle that the player can ride. It is steered like the player walks, towards a direction
 * relative to the camera, but it has to roll there: it turns wide at speed, cannot jump and
 * crashes into walls. It blocks nobody while it is parked. Simulation only; `BicycleView` shows it.
 */
export class Bicycle {
  /** On the ground between the wheels. */
  readonly position = new Vector3();
  readonly previousPosition = new Vector3();
  readonly velocity = new Vector3();
  readonly #world: CollisionWorld;
  readonly #home: BicyclePlacement;
  readonly #front = new Vector3();
  #facing = 0;
  #previousFacing = 0;
  #speed = 0;
  #fallSpeed = 0;
  /** -1 to 1, positive to the left. */
  #steering = 0;
  #lean = 0;
  #pitch = 0;
  #rolled = 0;
  #previousRolled = 0;
  #crank = 0;
  #ridden = false;
  #loaded = false;
  #crashed = false;

  constructor(world: CollisionWorld, home: BicyclePlacement) {
    this.#world = world;
    this.#home = home;
    this.reset();
  }

  get ridden(): boolean {
    return this.#ridden;
  }

  /** Whether it lies in a boat, where nobody gets onto it. */
  get loaded(): boolean {
    return this.#loaded;
  }

  get facing(): number {
    return this.#facing;
  }

  get speed(): number {
    return this.#speed;
  }

  /** How far the handlebar is turned, -1 to 1, positive to the left. */
  get steering(): number {
    return this.#steering;
  }

  /** Roll around its own forward axis, positive onto its left side. */
  get lean(): number {
    return this.#lean;
  }

  /** How far its nose points up on a slope, in radians. */
  get pitch(): number {
    return this.#pitch;
  }

  /** Angle of the pedals; the right one is up at 0. */
  get crank(): number {
    return this.#crank;
  }

  /** Whether it ran into something in the last step, hard enough to shake the rider. */
  get crashed(): boolean {
    return this.#crashed;
  }

  facingAt(alpha: number): number {
    return MathUtils.lerp(this.#previousFacing, this.#facing, alpha);
  }

  /** Meters rolled, for the wheels. */
  rolledAt(alpha: number): number {
    return MathUtils.lerp(this.#previousRolled, this.#rolled, alpha);
  }

  /** Puts it back to where it belongs, without a rider, or so many meters to the left of that. */
  reset(aside = 0): void {
    const { x, z, yaw } = this.#home;
    this.standAt({
      ...this.#home,
      x: x - Math.cos(yaw) * aside,
      z: z + Math.sin(yaw) * aside,
    });
  }

  /** Puts it somewhere else, without a rider. Its own place stays where it is. */
  standAt({ x, y, z, yaw }: BicyclePlacement): void {
    this.position.set(x, y ?? this.#world.terrainHeight(x, z), z);
    this.#facing = yaw;
    this.#ridden = false;
    this.#loaded = false;
    this.#stop();
    this.#pitch = Math.atan(this.#slope());
    this.#settle();
  }

  mount(): void {
    this.#ridden = true;
    this.#stop();
  }

  /** The rider gets off, and it stays where it is. Writes where they stand then into `out`. */
  dismount(out: Vector3): void {
    this.#ridden = false;
    this.#stop();
    this.#settle();
    // To the left, as everybody does.
    spotBeside(this.#world, this.position, this.#facing, [LEFT, RIGHT], out);
  }

  /** It is taken on board a boat, from under whoever sits on it. */
  load(): void {
    this.#ridden = false;
    this.#loaded = true;
    this.#pitch = 0;
    this.#stop();
  }

  /** Taken along by the boat, for this step. */
  carry(position: Vector3, facing: number): void {
    // Not all the way round, when the boat has turned past south.
    this.#facing = moveTowardsAngle(this.#facing, facing, Math.PI);
    this.position.copy(position);
  }

  /** One step with nobody on it. */
  rest(): void {
    this.#settle();
  }

  /** One step with a rider. Movement input is relative to `cameraYaw`. */
  step(dt: number, actions: PlayerActions, cameraYaw: number): void {
    this.#settle();
    this.#crashed = false;
    this.#steer(dt, actions, cameraYaw);
    this.#roll(dt);
    this.#fall(dt);
    const lean = this.#steering * CONFIG.lean * Math.min(this.#speed / CONFIG.sprintSpeed, 1);
    this.#lean = MathUtils.damp(this.#lean, lean, LEAN_DAMPING, dt);
    this.#pitch = MathUtils.damp(this.#pitch, Math.atan(this.#slope()), PITCH_DAMPING, dt);
  }

  /** The rider is stopped dead, e.g. by a dog in the way. */
  halt(): void {
    this.#stop();
  }

  #stop(): void {
    this.#speed = 0;
    this.#fallSpeed = 0;
    this.#steering = 0;
    this.#lean = 0;
    this.#crashed = false;
    this.velocity.set(0, 0, 0);
  }

  /** How steeply the land rises ahead, in meters per meter; on a bridge or a step it is level. */
  #slope(): number {
    const { x, y, z } = this.position;
    if (y > this.#world.terrainHeight(x, z) + STEP_HEIGHT / 2) return 0;
    const [aheadX, aheadZ] = [-Math.sin(this.#facing), -Math.cos(this.#facing)];
    const half = CONFIG.halfWheelbase;
    const front = this.#world.terrainHeight(x + aheadX * half, z + aheadZ * half);
    const rear = this.#world.terrainHeight(x - aheadX * half, z - aheadZ * half);
    return (front - rear) / (2 * half);
  }

  #settle(): void {
    this.previousPosition.copy(this.position);
    this.#previousFacing = this.#facing;
    this.#previousRolled = this.#rolled;
  }

  #steer(dt: number, { moveX, moveY, sprint }: PlayerActions, cameraYaw: number): void {
    const sin = Math.sin(cameraYaw);
    const cos = Math.cos(cameraYaw);
    const directionX = moveX * cos - moveY * sin;
    const directionZ = -moveX * sin - moveY * cos;
    const amount = Math.min(Math.hypot(directionX, directionZ), 1);
    let wanted = 0;
    let turned = 0;
    if (amount > 0) {
      const before = this.#facing;
      const heading = Math.atan2(-directionX, -directionZ);
      const pace = Math.min(this.#speed / CONFIG.sprintSpeed, 1);
      const turnRate = MathUtils.lerp(CONFIG.slowTurnRate, CONFIG.fastTurnRate, pace);
      const off = Math.abs(moveTowardsAngle(before, heading, Math.PI) - before);
      this.#facing = moveTowardsAngle(before, heading, turnRate * dt);
      turned = (this.#facing - before) / (turnRate * dt);
      // Nobody takes a hairpin at full speed.
      const cornering = MathUtils.lerp(1, CONFIG.corneringSpeed, Math.min(off / (Math.PI / 2), 1));
      wanted = amount * (sprint ? CONFIG.sprintSpeed : CONFIG.cruiseSpeed) * cornering;
    }
    this.#steering = MathUtils.damp(this.#steering, turned, 12, dt);

    const slope = this.#slope();
    let rate: number = CONFIG.acceleration;
    if (amount > 0) {
      // A hill is climbed slowly and flown down; the slowest climb is no faster than asked for.
      const helped = wanted - slope * CONFIG.slopeSpeed * amount;
      const least = Math.min(wanted, CONFIG.climbSpeed);
      wanted = MathUtils.clamp(helped, least, CONFIG.topSpeed);
      if (wanted < this.#speed) rate = CONFIG.braking;
    } else if (slope < -CONFIG.rollingSlope) {
      wanted = Math.min(-slope * CONFIG.slopeSpeed * 2, CONFIG.freeWheelSpeed);
      rate = CONFIG.freeWheelRate;
    } else {
      rate = CONFIG.coasting;
    }
    if (this.#world.isMire(this.position)) wanted *= CONFIG.mireSpeed;
    const change = MathUtils.clamp(wanted - this.#speed, -rate * dt, rate * dt);
    this.#speed += change;
    if (amount > 0) this.#crank += this.#speed * CONFIG.pedalRatio * dt;
  }

  #roll(dt: number): void {
    const { position, velocity } = this;
    const { x, z } = position;
    const before = this.#speed;
    velocity.set(-Math.sin(this.#facing) * before, 0, -Math.cos(this.#facing) * before);
    position.x += velocity.x * dt;
    position.z += velocity.z * dt;
    this.#clearFront();
    if (!this.#clear(position, RADIUS)) {
      // Wedged into a gap that is too narrow: staying put is always safe.
      position.x = x;
      position.z = z;
      velocity.set(0, 0, 0);
    }
    if (this.#isAtSea()) {
      // The rider brakes at the edge of it, as at the end of a jetty.
      position.x = x;
      position.z = z;
      this.#stop();
      return;
    }

    const after = Math.hypot(velocity.x, velocity.z);
    if (after < before - 1e-3) {
      if (before >= CONFIG.crashSpeed && after < before / 2) {
        this.#stop();
        this.#crashed = true;
      } else {
        this.#scrape(dt, after);
      }
    }
    this.#rolled += this.#speed * dt;
  }

  /** Whether the sea is too deep here to ride through. */
  #isAtSea(): boolean {
    const { x, y, z } = this.position;
    const ground = this.#world.groundHeight(x, z, SUPPORT_RADIUS, y + STEP_HEIGHT);
    return this.#world.surfaceHeight(x, z) - ground > CONFIG.fordDepth;
  }

  /** Along a wall it is turned to run along it, instead of grinding into it. */
  #scrape(dt: number, after: number): void {
    const { velocity } = this;
    if (after > 0.3) {
      const along = Math.atan2(-velocity.x, -velocity.z);
      this.#facing = moveTowardsAngle(this.#facing, along, CONFIG.scrapeTurnRate * dt);
    }
    this.#speed = Math.max(after, this.#speed - CONFIG.scrapeSlowdown * dt);
    // Square to the wall there is nowhere to go.
    if (after <= 0.3) this.#speed = after;
  }

  /** Keeps the front wheel out of walls by pushing the whole bicycle back, if there is room. */
  #clearFront(): void {
    const { position } = this;
    const front = this.#front;
    const x = position.x - Math.sin(this.#facing) * CONFIG.frontReach;
    const z = position.z - Math.cos(this.#facing) * CONFIG.frontReach;
    front.set(x, position.y, z);
    if (!this.#clear(front, CONFIG.frontRadius)) return;
    position.x += front.x - x;
    position.z += front.z - z;
  }

  #clear(spot: Vector3, radius: number): boolean {
    const { y } = this.position;
    return this.#world.resolveCircle(spot, this.velocity, radius, y + STEP_HEIGHT, y + HEIGHT);
  }

  /** Follows the ground over curbs and steps, and drops off anything higher. */
  #fall(dt: number): void {
    const { position } = this;
    const ground = this.#world.groundHeight(
      position.x,
      position.z,
      SUPPORT_RADIUS,
      position.y + STEP_HEIGHT,
    );
    if (position.y - ground <= STEP_HEIGHT) {
      position.y = ground;
      this.#fallSpeed = 0;
      return;
    }
    this.#fallSpeed += PLAYER_CONFIG.gravity * dt;
    position.y = Math.max(position.y - this.#fallSpeed * dt, ground);
  }
}
