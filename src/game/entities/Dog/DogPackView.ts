import { Group, type Camera, type Object3D } from 'three';
import { DOG_LOOKS } from '../../../data/dogLooks';
import { QUALITY_PRESETS } from '../../../data/settings';
import { ViewCuller } from '../../rendering/ViewCuller';
import { createToneRamp } from '../celShading';
import type { Dog } from './Dog';
import { DogAnimator, type DogMotion } from './DogAnimator';
import { DogCharacter } from './DogCharacter';

type Motion = { -readonly [Key in keyof DogMotion]: DogMotion[Key] };

/** A dog and its shadow fit into a sphere of this size around its paws. */
const CULL_RADIUS = 4;
/** Dogs further away than this are specks in the haze. */
const DRAW_DISTANCE = 70;
/** A shadow is only cast where the light around the player reaches. */
const SHADOW_DISTANCE = 40;

interface DogView {
  readonly dog: Dog;
  readonly character: DogCharacter;
  readonly animator: DogAnimator;
  readonly motion: Motion;
}

/**
 * Shows the dogs of a simulation: one animated character per dog. It only reads the dogs; nothing
 * here feeds back into what they do.
 */
export class DogPackView {
  readonly object = new Group();
  /** One shading ramp for all dogs, and for what they have in their mouths. */
  readonly tones = createToneRamp();
  readonly #views: readonly DogView[];
  readonly #culler = new ViewCuller();
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;

  constructor(dogs: readonly Dog[]) {
    this.object.name = 'dogs';
    this.#views = dogs.map((dog) => {
      const { id, look } = dog.profile;
      const character = new DogCharacter(id, DOG_LOOKS[look], this.tones);
      this.object.add(character.object);
      const motion: Motion = { state: dog.brain.state, speed: 0, turnSpeed: 0, attention: null };
      return { dog, character, animator: new DogAnimator(dog.profile), motion };
    });
  }

  /** Dogs are drawn with their outline up to this far from the camera. */
  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  /** Advances the animations by one simulation step. Call after the dogs have been stepped. */
  step(dt: number): void {
    for (const { dog, animator, motion } of this.#views) {
      motion.state = dog.brain.state;
      motion.speed = dog.body.speed;
      motion.turnSpeed = dog.body.turnSpeed;
      motion.attention = dog.attention;
      motion.trophy = dog.brain.hasTrophy;
      motion.asleep = dog.asleep;
      animator.step(dt, motion);
    }
  }

  /** Between the teeth of a dog, as last drawn. */
  mouthOf(dog: Dog): Object3D | null {
    return this.#views.find((view) => view.dog === dog)?.character.mouth ?? null;
  }

  /** Writes the dogs, interpolated by `alpha` between the last two steps, into the scene graph. */
  interpolate(alpha: number): void {
    for (const { dog, character, animator } of this.#views) {
      const { object } = character;
      object.position.lerpVectors(dog.body.previousPosition, dog.body.position, alpha);
      object.rotation.y = dog.body.facingAt(alpha);
      character.applyPose(animator.pose);
      character.shutEyes(animator.asleep);
    }
  }

  /**
   * Leaves out the dogs that the camera cannot see. Their skinned meshes are not culled by
   * themselves, since their bounds say nothing once they move; a generous sphere around each dog
   * does it here, wide enough for a shadow that falls into view from a dog just outside it. Call
   * after the camera has been placed for the frame.
   */
  cull(camera: Camera): void {
    this.#culler.set(camera);
    for (const { character } of this.#views) {
      const { position } = character.object;
      const away = position.distanceTo(camera.position);
      character.object.visible = away < DRAW_DISTANCE && this.#culler.sees(position, CULL_RADIUS);
      character.setDetail(away < this.#outlineDistance, away < SHADOW_DISTANCE);
    }
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp and the skeletons. */
  dispose(): void {
    this.tones.dispose();
    for (const { character } of this.#views) character.dispose();
  }
}
