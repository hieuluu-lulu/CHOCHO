import { Frustum, Matrix4, Sphere, type Camera, type Vector3 } from 'three';

/**
 * Tells whether something is in the camera's view, for what the renderer cannot cull by itself:
 * skinned meshes, whose bounds say nothing once they move. Set it once per frame, after the
 * camera has been placed.
 */
export class ViewCuller {
  readonly #frustum = new Frustum();
  readonly #projection = new Matrix4();
  readonly #reach = new Sphere();

  set(camera: Camera): void {
    camera.updateMatrixWorld();
    this.#projection.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix);
    this.#frustum.setFromProjectionMatrix(this.#projection);
  }

  /** Whether a sphere around a spot reaches into the view. */
  sees(center: Vector3, radius: number): boolean {
    this.#reach.center.copy(center);
    this.#reach.radius = radius;
    return this.#frustum.intersectsSphere(this.#reach);
  }
}
