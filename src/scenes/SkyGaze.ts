import type { Vector3 } from 'three';
import type { ThirdPersonCamera } from '../game/camera/ThirdPersonCamera';
import { CAMERA_CONFIG } from '../data/cameraConfig';

/** How fast the view comes round to what is in the sky, and how it eases up and down. */
const SWING = 1.5;
const TILT = 2.2;
/** What is looked at is this far above the middle of the view, so that the player is in it too. */
const ABOVE = 0.24;
/** The player stands a little beside the line and not in front of it. */
const ASIDE = 0.16;
/** Lower than this, whatever flies is still in view as it is. */
const LOW = 2.5;
/** The view has come down again when it is this close. */
const SETTLED = 0.02;

/**
 * Turns the camera to something that flies, and back to the ground when it is down again, for
 * whoever leaves the camera alone.
 */
export class SkyGaze {
  readonly #rig: ThirdPersonCamera;
  #raised = false;

  constructor(rig: ThirdPersonCamera) {
    this.#rig = rig;
  }

  /** One step, after the player's own looking around: from `eye`, at `flying` if there is anything. */
  step(dt: number, eye: Vector3, flying: Vector3 | null): void {
    const { initialPitch, pivotHeight } = CAMERA_CONFIG;
    if (flying && flying.y - eye.y > LOW) {
      const [x, z] = [flying.x - eye.x, flying.z - eye.z];
      const climb = Math.atan2(flying.y - eye.y - pivotHeight, Math.hypot(x, z));
      this.#raised = true;
      this.#rig.swingTowards(Math.atan2(-x, -z) + ASIDE, SWING * dt);
      this.#rig.tiltTowards(Math.min(ABOVE - climb, initialPitch), TILT, dt);
      return;
    }
    if (!this.#raised) return;
    this.#rig.tiltTowards(initialPitch, TILT, dt);
    this.#raised = this.#rig.pitch < initialPitch - SETTLED;
  }
}
