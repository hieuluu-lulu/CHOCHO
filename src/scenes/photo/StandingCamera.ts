import { MathUtils, type Camera } from 'three';
import { PHOTO_COUNTDOWN, type CameraPose } from '../../../shared/photo';
import { PHOTO_CONFIG as CONFIG } from '../../data/photo';
import { TripodView, type TripodParts } from '../../game/entities/Photo/TripodView';

/** What a camera does in a step that everybody hears: another second is gone, or there it goes. */
export type CameraBeat = 'tick' | 'shot' | null;

/** In the last second it ticks twice as fast. */
const HURRY = 1;
/** The lamp is on for this share of the time between two ticks. */
const LIT = 0.45;
/** So quickly a flash is gone, in seconds. */
const FLASH = 0.32;
/** A camera that has been turned goes there so fast in the windows of the others. */
const TURNING = 9;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * One camera that stands somewhere, the player's or a friend's: it unfolds, looks where it is told
 * to, and counts down once it is set off.
 */
export class StandingCamera {
  /** Whose it is, by their place in the room; null for the player's own. */
  readonly seat: number | null;
  readonly #view: TripodView;
  readonly #pose: Mutable<CameraPose>;
  /** How far it is unfolded, and whether it is to be. */
  #open = 0;
  #folds = false;
  /** Seconds until it goes off; null while nobody has set it off. */
  #left: number | null = null;
  #flash = 0;
  /** Seconds since it went off. */
  #since = Infinity;

  constructor(parts: TripodParts, seat: number | null, pose: CameraPose) {
    this.seat = seat;
    this.#view = new TripodView(parts);
    this.#pose = { ...pose };
  }

  get object(): TripodView['object'] {
    return this.#view.object;
  }

  get pose(): CameraPose {
    return this.#pose;
  }

  get left(): number | null {
    return this.#left;
  }

  /** Whether everybody still laughs about the last picture. */
  get amuses(): boolean {
    return this.#since < CONFIG.laugh;
  }

  /** Whether it is folded up, and nothing is left of it. */
  get gone(): boolean {
    return this.#folds && this.#open <= 0;
  }

  /** It stands, or is on the way to it: not when it is taken down. */
  get stands(): boolean {
    return !this.#folds;
  }

  /** It is where it is, and looks there: at once in the window of whoever turns it. */
  turn(pose: CameraPose, dt = Infinity): void {
    const own = this.#pose;
    if (Math.hypot(pose.x - own.x, pose.z - own.z) > 0.05) this.#open = 0;
    [own.x, own.y, own.z] = [pose.x, pose.y, pose.z];
    const share = Number.isFinite(dt) ? 1 - Math.exp(-TURNING * dt) : 1;
    const off = Math.atan2(Math.sin(pose.yaw - own.yaw), Math.cos(pose.yaw - own.yaw));
    own.yaw += off * share;
    own.pitch = MathUtils.lerp(own.pitch, pose.pitch, share);
    own.view = MathUtils.lerp(own.view, pose.view, share);
  }

  /** Smile! */
  setOff(): void {
    this.#left = PHOTO_COUNTDOWN;
  }

  fold(): void {
    this.#folds = true;
    this.#left = null;
  }

  /** Nobody has folded it after all. */
  stay(): void {
    this.#folds = false;
  }

  /** One step. `open` is how far whoever holds it has unfolded it; without it, it sees to that. */
  step(dt: number, open: number | null = null): CameraBeat {
    const way = this.#folds ? -dt / CONFIG.fold : dt / CONFIG.setUp;
    this.#open = this.#folds || open === null ? MathUtils.clamp(this.#open + way, 0, 1) : open;
    this.#flash = Math.max(this.#flash - dt / FLASH, 0);
    this.#since += dt;
    const before = this.#left;
    if (before === null) return null;
    const left = before - dt;
    if (left <= 0) {
      this.#left = null;
      this.#flash = 1;
      this.#since = 0;
      return 'shot';
    }
    this.#left = left;
    // The first one is heard as soon as it begins.
    return before === PHOTO_COUNTDOWN || beatsAt(before) !== beatsAt(left) ? 'tick' : null;
  }

  /** `hidden`: whoever looks through it does not see it. */
  update(hidden: boolean): void {
    const left = this.#left;
    const beat = left === null ? 0 : left > HURRY ? left % 1 : (left * 2) % 1;
    const lit = left !== null && beat > 1 - LIT;
    this.#view.show(this.#pose, this.#open, lit, this.#flash);
    this.#view.object.visible = !hidden && this.#open > 0;
  }

  face(camera: Camera): void {
    this.#view.face(camera);
  }

  dispose(): void {
    this.#view.dispose();
  }
}

/** How often it still ticks from here on. */
function beatsAt(left: number): number {
  return left > HURRY ? Math.ceil(left) + 1 : Math.ceil(left * 2);
}
