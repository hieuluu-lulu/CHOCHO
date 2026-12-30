import { Vector3 } from 'three';

/** How quickly the ball that is seen has caught up with the one that counts, per second. */
const CATCHES_UP = 10;

/**
 * The ball as it is drawn. Where it really is may change all at once: another window knows better,
 * or it is brought back to the middle. What is seen flies on as it did, and draws nearer to that
 * from step to step, so that it never jumps.
 */
export class ShownBall {
  readonly position = new Vector3();
  readonly previousPosition = new Vector3();
  /** Not before anything has been seen of it. */
  #seen = false;

  remember(): void {
    this.previousPosition.copy(this.position);
  }

  /** The ball is there now, and rolls like this. */
  follow(dt: number, { x, y, z }: Vector3, velocity: Vector3): void {
    if (!this.#seen) {
      this.put(x, y, z);
      return;
    }
    const left = Math.exp(-CATCHES_UP * dt);
    const { position } = this;
    position.x = x + (position.x + velocity.x * dt - x) * left;
    position.y = Math.max(y + (position.y + velocity.y * dt - y) * left, Math.min(y, 0.19));
    position.z = z + (position.z + velocity.z * dt - z) * left;
  }

  /** There at once, for whoever has not looked until now. */
  put(x: number, y: number, z: number): void {
    this.#seen = true;
    this.position.set(x, y, z);
    this.previousPosition.copy(this.position);
  }
}
