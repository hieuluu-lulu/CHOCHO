import { MathUtils, type DataTexture, type Object3D } from 'three';
import { DOG_LOOKS } from '../../../data/dogLooks';
import type { DogProfile } from '../../../data/dogs';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import type { Spot } from '../../navigation/Spot';
import { DogAnimator, type DogMotion } from './DogAnimator';
import { DogCharacter } from './DogCharacter';

/** How long the dog stands and looks about at either end, and how fast it turns round there. */
const REST = 2.4;
const TURN_RATE = 2.2;

type Motion = { -readonly [Key in keyof DogMotion]: DogMotion[Key] };

/**
 * A dog out for a stroll, for the picture behind the title: it trots from one spot to another,
 * stands a moment, turns round and trots back. It is scenery. It thinks nothing, senses nobody
 * and is in nobody's way; the dogs that live in an area are `Dog`s.
 */
export class Stroller {
  readonly #character: DogCharacter;
  readonly #animator: DogAnimator;
  readonly #motion: Motion = { state: 'WANDER', speed: 0, turnSpeed: 0, attention: null };
  readonly #ends: readonly [Spot, Spot];
  readonly #speed: number;
  /** Index of the end it is heading for. */
  #goal = 1;
  #rest = 0;
  #x: number;
  #z: number;
  #previousX: number;
  #previousZ: number;
  #facing: number;
  #previousFacing: number;

  constructor(profile: DogProfile, from: Spot, to: Spot, tones: DataTexture) {
    this.#character = new DogCharacter(`stroller-${profile.id}`, DOG_LOOKS[profile.look], tones);
    this.#animator = new DogAnimator(profile);
    this.#ends = [from, to];
    this.#speed = profile.walkSpeed;
    this.#x = this.#previousX = from.x;
    this.#z = this.#previousZ = from.z;
    this.#facing = this.#previousFacing = headingTo(from, to);
  }

  get object(): Object3D {
    return this.#character.object;
  }

  /** One simulation step. */
  step(dt: number): void {
    this.#previousX = this.#x;
    this.#previousZ = this.#z;
    this.#previousFacing = this.#facing;
    const goal = this.#ends[this.#goal] ?? this.#ends[0];
    const heading = Math.atan2(-(goal.x - this.#x), -(goal.z - this.#z));
    const motion = this.#motion;
    if (this.#rest > 0) {
      // Standing at an end: it comes round to face the way back.
      this.#rest -= dt;
      const before = this.#facing;
      this.#facing = moveTowardsAngle(this.#facing, heading, TURN_RATE * dt);
      motion.state = 'IDLE';
      motion.speed = 0;
      motion.turnSpeed = (this.#facing - before) / dt;
    } else {
      const left = Math.hypot(goal.x - this.#x, goal.z - this.#z);
      const stride = Math.min(this.#speed * dt, left);
      this.#facing = heading;
      this.#x -= Math.sin(heading) * stride;
      this.#z -= Math.cos(heading) * stride;
      motion.state = 'WANDER';
      motion.speed = stride / dt;
      motion.turnSpeed = 0;
      if (left - stride < 1e-3) {
        this.#goal = 1 - this.#goal;
        this.#rest = REST;
      }
    }
    this.#animator.step(dt, motion);
  }

  /** Writes the dog, between the last two steps, into the scene graph. */
  interpolate(alpha: number): void {
    const { object } = this.#character;
    object.position.set(
      MathUtils.lerp(this.#previousX, this.#x, alpha),
      0,
      MathUtils.lerp(this.#previousZ, this.#z, alpha),
    );
    object.rotation.y = MathUtils.lerp(this.#previousFacing, this.#facing, alpha);
    this.#character.applyPose(this.#animator.pose);
  }

  /** Releases what `disposeObject3D` cannot reach: the skeleton. */
  dispose(): void {
    this.#character.dispose();
  }
}

/** The way to face to walk from one spot to another; 0 looks along negative Z. */
function headingTo(from: Spot, to: Spot): number {
  return Math.atan2(-(to.x - from.x), -(to.z - from.z));
}
