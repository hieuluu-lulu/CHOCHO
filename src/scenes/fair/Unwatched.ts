import { Box3, Frustum, Matrix4, Vector3, type Camera } from 'three';
import type { Bounds } from '../../game/physics/CollisionWorld';

/** As high as what stands there reaches, with the lines and flags over it. */
const HEIGHT = 7;
/** Whoever is closer than this may walk into it with their next steps, wherever they look. */
const NEAR = 12;
/** And from farther away than this nobody can tell whether there is anything. */
const FAR = 170;

/** Whether nobody has an eye on a piece of ground, so that something can change there. */
export class Unwatched {
  readonly #box: Box3;
  readonly #eye = new Vector3();
  readonly #view = new Matrix4();
  readonly #frustum = new Frustum();
  /** Before the first picture there is nothing to be seen anywhere. */
  #now = true;

  constructor({ minX, maxX, minZ, maxZ }: Bounds) {
    this.#box = new Box3(new Vector3(minX, 0, minZ), new Vector3(maxX, HEIGHT, maxZ));
  }

  /** As of the last picture. */
  get now(): boolean {
    return this.#now;
  }

  /** Call after the camera has been placed. */
  look(camera: Camera): void {
    const away = this.#box.distanceToPoint(camera.getWorldPosition(this.#eye));
    this.#now = away > FAR || (away > NEAR && !this.#sees(camera));
  }

  #sees(camera: Camera): boolean {
    this.#view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    return this.#frustum.setFromProjectionMatrix(this.#view).intersectsBox(this.#box);
  }
}
