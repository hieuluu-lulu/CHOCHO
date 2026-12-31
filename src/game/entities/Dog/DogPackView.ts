import { Group, type Camera, type Object3D } from 'three';
import { DOG_LOOKS } from '../../../data/dogLooks';
import { QUALITY_PRESETS } from '../../../data/settings';
import { AT_ONCE, type Works } from '../../../utils/Works';
import type { Spot } from '../../navigation/Spot';
import { ViewCuller } from '../../rendering/ViewCuller';
import { createToneRamp } from '../celShading';
import type { Dog } from './Dog';
import { DogAnimator, type DogMotion } from './DogAnimator';
import { DogCharacter } from './DogCharacter';
import { DogThoughts } from './DogThoughts';

type Motion = { -readonly [Key in keyof DogMotion]: DogMotion[Key] };

/** A dog and its shadow fit into a sphere of this size around its paws. */
const CULL_RADIUS = 4;
/** Dogs further away than this are specks in the haze. */
const DRAW_DISTANCE = 70;
/** A shadow is only cast where the light around the player reaches. */
const SHADOW_DISTANCE = 40;
/** Something odd is of interest from no farther than this. */
const ODD = 9;

interface DogView {
  readonly dog: Dog;
  readonly character: DogCharacter;
  readonly animator: DogAnimator;
  readonly motion: Motion;
  /** What it has in mind, over its head; null for a dog that has never been on duty. */
  thoughts: DogThoughts | null;
}

/**
 * Shows the dogs of a simulation: one animated character per dog. It only reads the dogs; nothing
 * here feeds back into what they do.
 */
export class DogPackView {
  readonly object = new Group();
  /** One shading ramp for all dogs, and for what they have in their mouths. */
  readonly tones = createToneRamp();
  /** Something very odd that goes on over there: whoever is near looks at it, head to one side. */
  oddity: Spot | null = null;
  readonly #views: DogView[] = [];
  readonly #culler = new ViewCuller();
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;
  /** Something that dogs at rest look up at, if it is not far; null for nothing. */
  #curious: { readonly x: number; readonly z: number; readonly reach: number } | null = null;

  constructor(dogs: readonly Dog[], works: Works = AT_ONCE) {
    this.object.name = 'dogs';
    for (const dog of dogs)
      works.soon(() => {
        const { id, look } = dog.profile;
        const character = new DogCharacter(id, DOG_LOOKS[look], this.tones);
        this.object.add(character.object);
        const motion: Motion = { state: dog.brain.state, speed: 0, turnSpeed: 0, attention: null };
        const animator = new DogAnimator(dog.profile);
        this.#views.push({ dog, character, animator, motion, thoughts: null });
      });
  }

  /** Dogs are drawn with their outline up to this far from the camera. */
  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  /**
   * Something is worth a look, for dogs at rest that are no farther away from it than `reach`: ears
   * up, and a tilted head. Null once it is not any more.
   */
  lookAt(spot: { readonly x: number; readonly z: number; readonly reach: number } | null): void {
    this.#curious = spot;
  }

  /** Advances the animations by one simulation step. Call after the dogs have been stepped. */
  step(dt: number): void {
    for (const view of this.#views) {
      const { dog, animator, motion } = view;
      motion.state = dog.brain.state;
      motion.speed = dog.body.speed;
      motion.turnSpeed = dog.body.turnSpeed;
      motion.attention = dog.attention ?? this.#glanceOf(dog);
      motion.curious = dog.attention === null && motion.attention !== null;
      motion.trophy = dog.brain.hasTrophy;
      motion.asleep = dog.asleep;
      motion.lies = dog.lies;
      motion.puzzled = false;
      const { oddity } = this;
      if (oddity) {
        const { x, z } = dog.body.position;
        motion.puzzled = Math.hypot(oddity.x - x, oddity.z - z) < ODD;
        if (motion.puzzled) motion.attention = dog.body.bearingTo(oddity.x, oddity.z);
      }
      animator.step(dt, motion);
      if (!view.thoughts && dog.brain.duty) {
        view.thoughts = new DogThoughts();
        this.object.add(view.thoughts.object);
      }
      view.thoughts?.step(dt, dog);
    }
  }

  /** Where a dog finds what is worth a look; null while it has something better to do. */
  #glanceOf({ asleep, body, brain }: Dog): number | null {
    const spot = this.#curious;
    if (!spot || asleep || brain.state !== 'IDLE') return null;
    const { x, z } = body.position;
    if (Math.hypot(spot.x - x, spot.z - z) > spot.reach) return null;
    return body.bearingTo(spot.x, spot.z);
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
    for (const { dog, character, thoughts } of this.#views) {
      const { position } = character.object;
      const away = position.distanceTo(camera.position);
      character.object.visible = away < DRAW_DISTANCE && this.#culler.sees(position, CULL_RADIUS);
      character.setDetail(away < this.#outlineDistance, away < SHADOW_DISTANCE);
      if (!thoughts) continue;
      thoughts.object.visible = character.object.visible;
      if (thoughts.object.visible) thoughts.draw(position, dog.profile.height, camera);
    }
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp and the skeletons. */
  dispose(): void {
    this.tones.dispose();
    for (const { character } of this.#views) character.dispose();
  }
}
