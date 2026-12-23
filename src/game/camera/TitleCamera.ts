import type { PerspectiveCamera } from 'three';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';

/** How an area is shown behind the title. Distances in meters, angles in radians, time in seconds. */
export interface TitleShot {
  /** What the camera looks at. */
  readonly focus: Point3;
  /** How far from the focus the camera is, on the ground, and how far above it. */
  readonly distance: number;
  readonly height: number;
  /** The side it looks from, around Y; 0 looks along negative Z. */
  readonly yaw: number;
  /** How far it sways to either side of that, and how long one sway there and back takes. */
  readonly swing: number;
  readonly period: number;
  /**
   * The menu covers part of the picture: one side of a wide screen, the bottom of an upright
   * one. So that the focus is seen beside or above it, the camera looks this far to the left of
   * the focus on a wide screen, and this far below it on an upright one.
   */
  readonly aside: number;
  readonly below: number;
  /** Two spots between which a dog strolls through the picture; null where none does. */
  readonly stroll: { readonly from: Spot; readonly to: Spot } | null;
}

/**
 * The camera behind the title: it looks at one spot and sways slowly from side to side. It takes
 * nothing in its way into account; a shot is chosen so that nothing is.
 */
export class TitleCamera {
  readonly #camera: PerspectiveCamera;
  readonly #shot: TitleShot;

  constructor(camera: PerspectiveCamera, shot: TitleShot) {
    this.#camera = camera;
    this.#shot = shot;
  }

  /** The way the camera looks at a point in time, around Y. */
  yawAt(time: number): number {
    const { yaw, swing, period } = this.#shot;
    return yaw + Math.sin((time / period) * Math.PI * 2) * swing;
  }

  /** Places the camera for a point in time. */
  apply(time: number): void {
    const { focus, distance, height, aside, below } = this.#shot;
    const yaw = this.yawAt(time);
    const wide = this.#camera.aspect >= 1;
    // To the camera's left, on the ground.
    const [leftX, leftZ] = [-Math.cos(yaw), Math.sin(yaw)];
    const shift = wide ? aside : 0;
    const [x, z] = [focus.x + leftX * shift, focus.z + leftZ * shift];
    const y = focus.y - (wide ? 0 : below);
    this.#camera.position.set(
      x + Math.sin(yaw) * distance,
      focus.y + height,
      z + Math.cos(yaw) * distance,
    );
    this.#camera.lookAt(x, y, z);
  }
}
