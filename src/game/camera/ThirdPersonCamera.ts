import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { CAMERA_CONFIG, type CameraConfig } from '../../data/cameraConfig';
import type { CollisionWorld } from '../physics/CollisionWorld';

/** How far the camera is thrown by the hardest jolt, in meters, and how long a jolt lasts. */
const JOLT_REACH = 0.07;
const JOLT_TIME = 0.28;
/** At so many places along its arm the camera makes sure that it is above the land. */
const LAND_CHECKS = 8;
/** In a small room it tries so many ways to look down more steeply. */
const CLIMBS = 6;

/**
 * Spring-arm camera behind a followed point. It eases after the target and shortens its arm whenever
 * solid geometry gets in between; in a room, where that is most of the time, it also climbs up along
 * the wall, so that whoever it follows can be seen.
 */
export class ThirdPersonCamera {
  readonly #camera: PerspectiveCamera;
  readonly #world: CollisionWorld;
  readonly #config: CameraConfig;
  readonly #pivot = new Vector3();
  readonly #previousPivot = new Vector3();
  readonly #direction = new Vector3();
  /** From where its arm goes back: the followed point, or as far beside it as it looks past it. */
  readonly #from = new Vector3();
  readonly #lookAt = new Vector3();
  #yaw = 0;
  #previousYaw = 0;
  #pitch: number;
  #previousPitch: number;
  #distance: number;
  #jolt = 0;
  #time = 0;
  #previousDistance: number;
  /** Share of its length to which the arm is let out. */
  #out = 1;
  /** Whether it comes closer, to show what somebody does with their hands. */
  closeUp = false;
  /** So many times as long as usual its arm is: to see more than one boat on the river. */
  reach = 1;
  /** So much higher than usual it looks: over the water, for somebody who swims. */
  lift = 0;
  /** So far to the right it goes, in meters, to look past somebody's shoulder and not at their back. */
  shoulder = 0;
  #aside = 0;
  #previousAside = 0;
  /** Whether it is between the walls of a room, with its target. */
  indoors = false;
  /** How much more steeply it looks down than it was told to, for want of room behind the target. */
  #climb = 0;
  #previousClimb = 0;
  /** How long its arm is where nothing is in the way: it eases between a room and the open. */
  #length: number;

  constructor(
    camera: PerspectiveCamera,
    world: CollisionWorld,
    config: CameraConfig = CAMERA_CONFIG,
  ) {
    this.#camera = camera;
    this.#world = world;
    this.#config = config;
    this.#pitch = config.initialPitch;
    this.#previousPitch = config.initialPitch;
    this.#distance = config.distance;
    this.#previousDistance = config.distance;
    this.#length = config.distance;
  }

  /** Heading the camera looks along; 0 is negative Z. */
  get yaw(): number {
    return this.#yaw;
  }

  get pitch(): number {
    return this.#pitch;
  }

  /** Current arm length after obstacle avoidance. */
  get distance(): number {
    return this.#distance;
  }

  /** Whether there is enough room to show the followed character. */
  get hasRoomForTarget(): boolean {
    const { indoors, hidePlayerDistance, besideTarget } = this.#config;
    if (Math.abs(this.#aside) > besideTarget) return true;
    return this.#distance >= (this.indoors ? indoors : { hidePlayerDistance }).hidePlayerDistance;
  }

  /** How long its arm could be if it looked along another heading from where it is. */
  roomAlong(yaw: number): number {
    return this.#freeDistance(this.#pitch + this.#climb, yaw);
  }

  /** Jumps straight behind the target, without easing. */
  snapTo(target: Vector3, yaw: number): void {
    this.#pivot.copy(target);
    this.#pivot.y += this.#config.pivotHeight;
    this.#yaw = yaw;
    this.#pitch = this.#config.initialPitch;
    this.#length = this.#wantedLength;
    this.#climb = this.#wantedClimb();
    this.#aside = 0;
    this.#distance = this.#freeDistance(this.#pitch + this.#climb);
    this.#rememberState();
  }

  /** Applies player look input. Call before moving the target, so movement uses the new heading. */
  look(deltaX: number, deltaY: number): void {
    this.#rememberState();
    const { minPitch, maxPitch } = this.#config;
    this.#yaw -= deltaX;
    // From above a board one comes down without a jump.
    const most = Math.max(maxPitch, this.#pitch);
    this.#pitch = MathUtils.clamp(this.#pitch + deltaY, minPitch, most);
    this.#keepUpright();
  }

  /**
   * Swings round towards a heading, by `rate` radians at most: fastest when the heading is square
   * to the view, and not at all when it comes straight at the camera, so that somebody who turns
   * back is not spun round for ever. Call after `look`.
   */
  swingTowards(heading: number, rate: number): void {
    this.#yaw += Math.sin(heading - this.#yaw) * rate;
  }

  /** Raises or lowers the view towards a pitch, easing at `damping`. Call after `look`. */
  tiltTowards(pitch: number, damping: number, dt: number): void {
    const { minPitch, indoors } = this.#config;
    const wanted = MathUtils.clamp(pitch, minPitch, indoors.steepest);
    this.#pitch = MathUtils.damp(this.#pitch, wanted, damping, dt);
  }

  /**
   * Jolts the camera: `strength` from 0 to 1, where 1 is the most it ever shakes, a few
   * centimeters for a quarter of a second. Jolts do not add up beyond that.
   */
  jolt(strength: number): void {
    this.#jolt = Math.min(Math.max(this.#jolt, strength), 1);
  }

  /** Follows the target for one step. */
  follow(dt: number, target: Vector3): void {
    this.#time += dt;
    this.#jolt = Math.max(this.#jolt - dt / JOLT_TIME, 0);
    const { pivotHeight, horizontalDamping, verticalDamping, recoverDamping } = this.#config;
    const pivot = this.#pivot;
    pivot.x = MathUtils.damp(pivot.x, target.x, horizontalDamping, dt);
    pivot.y = MathUtils.damp(pivot.y, target.y + pivotHeight + this.lift, verticalDamping, dt);
    pivot.z = MathUtils.damp(pivot.z, target.z, horizontalDamping, dt);

    const { closeUp, closeUpDamping } = this.#config;
    this.#out = MathUtils.damp(this.#out, this.closeUp ? closeUp : this.reach, closeUpDamping, dt);
    const { climbDamping, lengthDamping } = this.#config.indoors;
    this.#length = MathUtils.damp(this.#length, this.#wantedLength, lengthDamping, dt);
    this.#climb = MathUtils.damp(this.#climb, this.#wantedClimb(), climbDamping, dt);
    this.#keepUpright();
    this.#aside = MathUtils.damp(this.#aside, this.#freeAside(), closeUpDamping, dt);
    const free = this.#freeDistance(this.#pitch + this.#climb);
    this.#distance =
      free < this.#distance ? free : MathUtils.damp(this.#distance, free, recoverDamping, dt);
  }

  /** How far to the side it can go: up to whatever stands there. */
  #freeAside(): number {
    if (this.shoulder === 0) return 0;
    const side = this.#direction.set(Math.cos(this.#yaw), 0, -Math.sin(this.#yaw));
    side.multiplyScalar(Math.sign(this.shoulder));
    const { clearance } = this.#config;
    const free = this.#world.castSphere(this.#pivot, side, Math.abs(this.shoulder), clearance);
    return Math.sign(this.shoulder) * free;
  }

  /** Writes the camera transform for a moment between the last two steps. */
  apply(alpha: number): void {
    const yaw = MathUtils.lerp(this.#previousYaw, this.#yaw, alpha);
    const pitch =
      MathUtils.lerp(this.#previousPitch, this.#pitch, alpha) +
      MathUtils.lerp(this.#previousClimb, this.#climb, alpha);
    // When the arm shortens, use the new length at once instead of showing the inside of a wall.
    const distance = Math.min(
      MathUtils.lerp(this.#previousDistance, this.#distance, alpha),
      this.#distance,
    );
    this.#lookAt.lerpVectors(this.#previousPivot, this.#pivot, alpha);
    this.#camera.position.copy(this.#lookAt).addScaledVector(this.#arm(yaw, pitch), distance);
    const aside = MathUtils.lerp(this.#previousAside, this.#aside, alpha);
    this.#camera.position.x += Math.cos(yaw) * aside;
    this.#camera.position.z -= Math.sin(yaw) * aside;
    this.#camera.rotation.set(-pitch, yaw, 0, 'YXZ');
    if (this.#jolt <= 0) return;
    // Strongest at once and gone in a moment; two rates that never meet make it a rattle.
    const reach = this.#jolt * this.#jolt * JOLT_REACH;
    this.#camera.position.x += Math.sin(this.#time * 83) * reach;
    this.#camera.position.y += Math.sin(this.#time * 97 + 1.3) * reach;
  }

  #rememberState(): void {
    this.#previousPivot.copy(this.#pivot);
    this.#previousYaw = this.#yaw;
    this.#previousPitch = this.#pitch;
    this.#previousClimb = this.#climb;
    this.#previousDistance = this.#distance;
    this.#previousAside = this.#aside;
  }

  get #wantedLength(): number {
    return this.indoors ? this.#config.indoors.distance : this.#config.distance;
  }

  /** Whoever looks down themselves needs less of the climb; both together never go over the top. */
  #keepUpright(): void {
    const most = Math.max(this.#config.indoors.steepest - this.#pitch, 0);
    this.#climb = Math.min(this.#climb, most);
  }

  /** How much more steeply it has to look down for the target to be seen in a small room. */
  #wantedClimb(): number {
    if (!this.indoors) return 0;
    const { enough, steepest } = this.#config.indoors;
    let [climb, most] = [0, this.#freeDistance(this.#pitch)];
    const further = Math.max(steepest - this.#pitch, 0) / CLIMBS;
    for (let step = 1; step <= CLIMBS && most < enough && further > 0; step += 1) {
      const free = this.#freeDistance(this.#pitch + step * further);
      if (free > most) [climb, most] = [step * further, free];
    }
    return climb;
  }

  #freeDistance(pitch: number, yaw = this.#yaw): number {
    const { clearance } = this.indoors ? this.#config.indoors : this.#config;
    const distance = this.#length * this.#out;
    const pivot = this.#from.copy(this.#pivot);
    pivot.x += Math.cos(yaw) * this.#aside;
    pivot.z -= Math.sin(yaw) * this.#aside;
    const arm = this.#arm(yaw, pitch);
    const free = this.#world.castSphere(pivot, arm, distance, clearance);
    // A dyke or a mound behind the target stops it as a wall does.
    const step = distance / LAND_CHECKS;
    for (let check = 1; check <= LAND_CHECKS && check * step < free + step; check += 1) {
      const reach = Math.min(check * step, free);
      const land = this.#world.surfaceHeight(pivot.x + arm.x * reach, pivot.z + arm.z * reach);
      const over = pivot.y + arm.y * reach - land - clearance;
      if (over >= 0 || land <= 0) continue;
      const before = (check - 1) * step;
      const landBefore = this.#world.surfaceHeight(
        pivot.x + arm.x * before,
        pivot.z + arm.z * before,
      );
      const overBefore = Math.max(pivot.y + arm.y * before - landBefore - clearance, 0);
      return before + ((reach - before) * overBefore) / Math.max(overBefore - over, 1e-6);
    }
    return free;
  }

  /**
   * Unit vector from the look-at point back to the camera. Looking up at the sky, the camera stays
   * where it is, just above the ground, and only turns.
   */
  #arm(yaw: number, pitch: number): Vector3 {
    const slope = Math.max(pitch, this.#config.lowestArm);
    const horizontal = Math.cos(slope);
    return this.#direction.set(
      Math.sin(yaw) * horizontal,
      Math.sin(slope),
      Math.cos(yaw) * horizontal,
    );
  }
}
