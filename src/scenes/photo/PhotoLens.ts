import { MathUtils, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import type { CameraPose } from '../../../shared/photo';
import { PHOTO_CONFIG as CONFIG } from '../../data/photo';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import { PICTURE_ASPECT, viewAround } from '../../game/photo/frame';

/** The camera swings round whoever stands before it, and looks at them there. */
const MIDDLE = 0.95;
/** So close to a wall it comes on the way, and no closer. */
const CLEARANCE = 0.2;
const NEAR = 0.1;

/**
 * Puts the camera of the scene where the lens of a tripod is: at once for a picture, and in a
 * swing round the player for whoever begins to look through it.
 */
export class PhotoLens {
  readonly #world: CollisionWorld;
  readonly #at = new Vector3();
  readonly #middle = new Vector3();
  readonly #way = new Vector3();
  readonly #turn = new Quaternion();
  readonly #swung = new Quaternion();
  readonly #tilt = new Quaternion();

  constructor(world: CollisionWorld) {
    this.#world = world;
  }

  /** Exactly as the picture is taken. */
  take(camera: PerspectiveCamera, pose: CameraPose): void {
    this.#place(camera, pose);
    camera.aspect = PICTURE_ASPECT;
    camera.fov = MathUtils.radToDeg(pose.view);
    this.#settle(camera);
  }

  /**
   * `share` of the way from where the camera is to behind the lens, past `subject`, at whose feet
   * that is. The picture is then in the middle of the window, with some room round it.
   */
  look(camera: PerspectiveCamera, pose: CameraPose, share: number, subject: Vector3): void {
    const eased = MathUtils.smootherstep(share, 0, 1);
    const wide = MathUtils.radToDeg(viewAround(pose.view, camera.aspect));
    const fov = MathUtils.lerp(camera.fov, wide, eased);
    if (share < 1) this.#swing(camera, pose, eased, subject);
    else this.#place(camera, pose);
    camera.fov = fov;
    this.#settle(camera);
  }

  #place(camera: PerspectiveCamera, { x, y, z, yaw, pitch }: CameraPose): void {
    camera.position.set(x, y + CONFIG.lens, z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  #settle(camera: PerspectiveCamera): void {
    camera.near = NEAR;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Round the player, the shorter way, and never through a wall. */
  #swing(camera: PerspectiveCamera, pose: CameraPose, share: number, subject: Vector3): void {
    const { lerp } = MathUtils;
    const middle = this.#middle.copy(subject);
    middle.y += MIDDLE;
    const from = this.#way.subVectors(camera.position, middle);
    const [startReach, startAngle, startUp] = [
      Math.hypot(from.x, from.z),
      Math.atan2(from.x, from.z),
      from.y,
    ];
    const [x, z] = [pose.x - middle.x, pose.z - middle.z];
    const reach = lerp(startReach, Math.hypot(x, z), share);
    const off = Math.atan2(x, z) - startAngle;
    const angle = startAngle + Math.atan2(Math.sin(off), Math.cos(off)) * share;
    const up = lerp(startUp, pose.y + CONFIG.lens - middle.y, share);
    const way = this.#way.set(Math.sin(angle) * reach, up, Math.cos(angle) * reach);
    const length = Math.max(way.length(), 1e-3);
    way.divideScalar(length);
    const free = this.#world.castSphere(middle, way, length, CLEARANCE);
    this.#at.copy(middle).addScaledVector(way, Math.max(free, 0.3));
    this.#turn.copy(camera.quaternion);
    camera.position.copy(this.#at);
    camera.lookAt(middle);
    const around = this.#at.set(0, 0, 0);
    // It begins as the one camera looked, looks at the player on the way, and ends as the other.
    const swung = this.#swung.copy(camera.quaternion);
    camera.quaternion.copy(this.#turn).slerp(swung, MathUtils.smoothstep(share, 0, 0.3));
    this.#turn.setFromAxisAngle(around.set(0, 1, 0), pose.yaw);
    this.#turn.multiply(this.#tilt.setFromAxisAngle(around.set(1, 0, 0), pose.pitch));
    camera.quaternion.slerp(this.#turn, MathUtils.smoothstep(share, 0.6, 1));
  }
}
