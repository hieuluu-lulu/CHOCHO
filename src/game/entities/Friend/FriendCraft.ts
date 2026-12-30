import { Group, MathUtils, type Color, type Vector3 } from 'three';
import { CRAFTED_KINDS, craftOf, type CraftedKind } from '../../../data/fair';
import type { CraftWork } from '../../pastimes/fair/LanternMaking';
import { turnOf } from '../Fair/craftHands';
import { CraftView } from '../Fair/CraftView';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** How quickly what is drawn follows what was reported, per second. */
const FOLLOWS = 9;
/** More than this, in steps, has been missed: it is not made up for before one's eyes. */
const MISSED = 1;

/** The lantern that a friend makes on the mat: it grows here as it does before their own eyes. */
export class FriendCraft implements CraftWork {
  readonly object = new Group();
  readonly #place = { x: 0, z: 0, yaw: 0, floor: 0 };
  /** Made for whoever sits down there. */
  #view: CraftView | null = null;
  #active = false;
  #kind: CraftedKind = CRAFTED_KINDS[0];
  #work = 0;

  /** Where they sit; null while they do not. */
  get place(): Readonly<{ x: number; z: number; yaw: number; floor: number }> | null {
    return this.#active ? this.#place : null;
  }

  get kind(): CraftedKind {
    return this.#kind;
  }

  get work(): number {
    return this.#work;
  }

  get laid(): number {
    return Math.ceil(this.#work);
  }

  get progress(): number {
    return this.laid === 0 ? 1 : this.#work - this.laid + 1;
  }

  /** What they make, and where its candle is; null while they make nothing. */
  get shown(): CraftView | null {
    return this.#active ? this.#view : null;
  }

  setLight(light: Color): void {
    this.#view?.setLight(light);
  }

  /** They have reported this, and sit there; `pose` is theirs. */
  update(
    code: number,
    feet: Readonly<Vector3>,
    yaw: number,
    pose: PlayerPose,
    seconds: number,
  ): void {
    const crafted = craftOf(code);
    if (!crafted) {
      if (!this.#active) return;
      this.#active = false;
      this.#view?.update(feet, yaw, pose, 0);
      return;
    }
    const { kind, work } = crafted;
    const ahead = work - this.#work;
    const jumps = !this.#active || kind !== this.#kind || ahead < 0 || ahead > MISSED;
    this.#work = jumps ? work : MathUtils.damp(this.#work, work, FOLLOWS, seconds);
    // What is as good as done is done: the last of a step is not left hanging in the air.
    if (work - this.#work < 0.004) this.#work = work;
    this.#kind = kind;
    this.#active = true;
    Object.assign(this.#place, { x: feet.x, z: feet.z, yaw, floor: feet.y });
    if (!this.#view) {
      this.#view = new CraftView(this);
      this.object.add(this.#view.object);
    }
    this.#view.step(seconds);
    this.#view.update(feet, yaw, pose, turnOf(yaw, kind));
  }

  dispose(): void {
    this.#view?.dispose();
  }
}
