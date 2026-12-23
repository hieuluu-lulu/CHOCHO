import { Group, type DataTexture, type PerspectiveCamera } from 'three';
import { DOG_PROFILES } from '../data/dogs';
import { TitleCamera, type TitleShot } from '../game/camera/TitleCamera';
import { createToneRamp } from '../game/entities/celShading';
import { Stroller } from '../game/entities/Dog/Stroller';

/**
 * What an area shows behind the title that it does not show in play: the camera that sways over
 * it, and the dog that strolls through the picture. The dog is Bông, out for a walk.
 */
export class TitleStage {
  readonly object = new Group();
  readonly #camera: TitleCamera;
  readonly #stroller: Stroller | null;
  /** The dog's shading ramp; none where no dog strolls. */
  readonly #tones: DataTexture | null;

  constructor(camera: PerspectiveCamera, shot: TitleShot) {
    this.object.name = 'title-stage';
    this.object.visible = false;
    this.#camera = new TitleCamera(camera, shot);
    const { stroll } = shot;
    this.#tones = stroll ? createToneRamp() : null;
    this.#stroller =
      stroll && this.#tones
        ? new Stroller(DOG_PROFILES.bong, stroll.from, stroll.to, this.#tones)
        : null;
    if (this.#stroller) this.object.add(this.#stroller.object);
  }

  /** Shows the title's dog, or puts it away for the game. */
  show(shown: boolean): void {
    this.object.visible = shown;
  }

  /** The way the title's camera looks at a point in time, around Y. */
  yawAt(time: number): number {
    return this.#camera.yawAt(time);
  }

  /** One simulation step. */
  step(dt: number): void {
    this.#stroller?.step(dt);
  }

  /** Places the camera and the dog for a point in time, between the last two steps. */
  interpolate(alpha: number, time: number): void {
    this.#stroller?.interpolate(alpha);
    this.#camera.apply(time);
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp and the skeleton. */
  dispose(): void {
    this.#tones?.dispose();
    this.#stroller?.dispose();
  }
}
