import { Vector3, type Camera, type DataTexture, type Object3D } from 'three';
import { wrapAngle, type Motion } from '../../../../shared/motion';
import { PUPPY_DOINGS, puppyFrom, type PuppyLook } from '../../../data/puppy';
import { PuppyView } from '../Puppy/PuppyView';

/** Farther than this from one picture to the next it did not run: it is somewhere else now. */
const LEAP = 2;
/** How quickly its speed is made out from where it has been, per second. */
const STEADY = 12;
/** Whatever a puppy that rests has turned to, if not to its owner, is what it looks at. */
const TURNED = 0.9;

/**
 * The puppy of a friend, drawn from what their window tells of it: where it is and what it does.
 * How fast it runs, and with that how its legs go, is made out from where it has been.
 */
export class FriendPuppy {
  readonly #view: PuppyView;
  readonly #position = new Vector3();
  readonly #motion = { speed: 0, turnSpeed: 0 };
  #facing = 0;
  #code = 0;
  #look: PuppyLook | null = null;

  constructor(tones: DataTexture) {
    this.#view = new PuppyView(tones);
  }

  get object(): Object3D {
    return this.#view.object;
  }

  /** Shows it as it was told to be, `seconds` after the last time. */
  update(told: Readonly<Motion>, seconds: number): void {
    if (told.puppy !== this.#code) {
      this.#code = told.puppy;
      this.#look = puppyFrom(told.puppy);
    }
    this.#view.show(this.#look);
    if (!this.#look) return;
    const { puppyX: x, puppyY: y, puppyZ: z, puppyFacing: facing } = told;
    const position = this.#position;
    const motion = this.#motion;
    if (seconds > 0) {
      const moved = Math.hypot(x - position.x, z - position.z);
      const speed = moved > LEAP ? 0 : moved / seconds;
      const share = Math.min(STEADY * seconds, 1);
      motion.speed += (speed - motion.speed) * share;
      motion.turnSpeed += (wrapAngle(facing - this.#facing) / seconds - motion.turnSpeed) * share;
    }
    position.set(x, y, z);
    this.#facing = facing;
    const doing = PUPPY_DOINGS[told.puppyDoing] ?? PUPPY_DOINGS[0];
    // It looks at whoever it belongs to, if not into the lens of a camera.
    const heading = Math.atan2(x - told.x, z - told.z);
    const bearing = wrapAngle(heading - facing);
    const elsewhere = doing === 'rides' || (doing === 'rests' && Math.abs(bearing) > TURNED);
    const attention = elsewhere ? 0 : bearing;
    this.#view.update(doing, motion, attention, seconds);
    this.#view.place(position, facing);
  }

  /**
   * It is taken along by whatever its friend sits in: in the basket of their bicycle, if that is
   * what they ride, or else beside where they are drawn. Call once both have been posed.
   */
  goAlong(told: Readonly<Motion>, drawn: Readonly<Vector3>, basket: Object3D | null): void {
    if (!this.#look || PUPPY_DOINGS[told.puppyDoing] !== 'rides') return;
    if (basket) {
      this.#view.sitIn(basket);
      return;
    }
    const { x, y, z } = drawn;
    const { position } = this.#view.object;
    position.set(x + told.puppyX - told.x, y + told.puppyY - told.y, z + told.puppyZ - told.z);
  }

  cull(camera: Camera): void {
    this.#view.cull(camera);
  }

  dispose(): void {
    this.#view.dispose();
  }
}
