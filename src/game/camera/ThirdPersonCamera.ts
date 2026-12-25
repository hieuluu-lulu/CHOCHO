import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { CAMERA_CONFIG, type CameraConfig } from '../../data/cameraConfig';
import type { CollisionWorld } from '../physics/CollisionWorld';

/**
 * Spring-arm camera behind a followed point. It eases after the target and shortens its arm whenever
 * solid geometry gets in between.
 */
/** How far the camera is thrown by the hardest jolt, in meters, and how long a jolt lasts. */
const JOLT_REACH = 0.07;
const JOLT_TIME = 0.28;
/** At so many places along its arm the camera makes sure that it is above the land. */
const LAND_CHECKS = 8;

export class ThirdPersonCamera {
  readonly #camera: PerspectiveCamera;
  readonly #world: CollisionWorld;
  readonly #config: CameraConfig;
  readonly #pivot = new Vector3();
  readonly #previousPivot = new Vector3();
  readonly #direction = new Vector3();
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
  /** So much higher than usual it looks: over the water, for somebody who swims. */
  lift = 0;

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
    return this.#distance >= this.#config.hidePlayerDistance;
  }

  /** How long its arm could be if it looked along another heading from where it is. */
  roomAlong(yaw: number): number {
    return this.#freeDistance(yaw);
  }

  /** Jumps straight behind the target, without easing. */
  snapTo(target: Vector3, yaw: number): void {
    this.#pivot.copy(target);
    this.#pivot.y += this.#config.pivotHeight;
    this.#yaw = yaw;
    this.#pitch = this.#config.initialPitch;
    this.#distance = this.#freeDistance();
    this.#rememberState();
  }

  /** Applies player look input. Call before moving the target, so movement uses the new heading. */
  look(deltaX: number, deltaY: number): void {
    this.#rememberState();
    const { minPitch, maxPitch } = this.#config;
    this.#yaw -= deltaX;
    this.#pitch = MathUtils.clamp(this.#pitch + deltaY, minPitch, maxPitch);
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
    const { minPitch, maxPitch } = this.#config;
    const wanted = MathUtils.clamp(pitch, minPitch, maxPitch);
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
    this.#out = MathUtils.damp(this.#out, this.closeUp ? closeUp : 1, closeUpDamping, dt);
    const free = this.#freeDistance();
    this.#distance =
      free < this.#distance ? free : MathUtils.damp(this.#distance, free, recoverDamping, dt);
  }

  /** Writes the camera transform for a moment between the last two steps. */
  apply(alpha: number): void {
    const yaw = MathUtils.lerp(this.#previousYaw, this.#yaw, alpha);
    const pitch = MathUtils.lerp(this.#previousPitch, this.#pitch, alpha);
    // When the arm shortens, use the new length at once instead of showing the inside of a wall.
    const distance = Math.min(
      MathUtils.lerp(this.#previousDistance, this.#distance, alpha),
      this.#distance,
    );
    this.#lookAt.lerpVectors(this.#previousPivot, this.#pivot, alpha);
    this.#camera.position.copy(this.#lookAt).addScaledVector(this.#arm(yaw, pitch), distance);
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
    this.#previousDistance = this.#distance;
  }

  #freeDistance(yaw = this.#yaw): number {
    const { clearance } = this.#config;
    const distance = this.#config.distance * this.#out;
    const pivot = this.#pivot;
    const arm = this.#arm(yaw, this.#pitch);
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
