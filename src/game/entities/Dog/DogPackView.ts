import { Group } from 'three';
import { DOG_LOOKS } from '../../../data/dogLooks';
import { createToneRamp } from '../celShading';
import type { Dog } from './Dog';
import { DogAnimator, type DogMotion } from './DogAnimator';
import { DogCharacter } from './DogCharacter';

type Motion = { -readonly [Key in keyof DogMotion]: DogMotion[Key] };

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
  /** One shading ramp for all dogs. */
  readonly #tones = createToneRamp();
  readonly #views: readonly DogView[];

  constructor(dogs: readonly Dog[]) {
    this.object.name = 'dogs';
    this.#views = dogs.map((dog) => {
      const { id, look } = dog.profile;
      const character = new DogCharacter(id, DOG_LOOKS[look], this.#tones);
      this.object.add(character.object);
      const motion: Motion = { state: dog.brain.state, speed: 0, turnSpeed: 0, attention: null };
      return { dog, character, animator: new DogAnimator(dog.profile), motion };
    });
  }

  /** Advances the animations by one simulation step. Call after the dogs have been stepped. */
  step(dt: number): void {
    for (const { dog, animator, motion } of this.#views) {
      motion.state = dog.brain.state;
      motion.speed = dog.body.speed;
      motion.turnSpeed = dog.body.turnSpeed;
      motion.attention = dog.attention;
      animator.step(dt, motion);
    }
  }

  /** Writes the dogs, interpolated by `alpha` between the last two steps, into the scene graph. */
  interpolate(alpha: number): void {
    for (const { dog, character, animator } of this.#views) {
      const { object } = character;
      object.position.lerpVectors(dog.body.previousPosition, dog.body.position, alpha);
      object.rotation.y = dog.body.facingAt(alpha);
      character.applyPose(animator.pose);
    }
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp and the skeletons. */
  dispose(): void {
    this.#tones.dispose();
    for (const { character } of this.#views) character.dispose();
  }
}
