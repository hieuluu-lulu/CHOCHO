import { Box3, type Object3D, type Vector3 } from 'three';
import type { Later } from '../../utils/Works';

/**
 * A stretch of the world, which is left out of the picture when it is too far off to be seen. What
 * it looks like may only be made when it first comes into sight, see `WorldBuilder.raise`.
 */
export class Stretch {
  readonly object: Object3D;
  readonly #baking: Later<unknown> | null;
  /** While it is not baked yet: a little more than what it will take up. */
  #bounds: Box3;
  /** The one that casts its shadow. */
  #standIn: Object3D | null = null;
  #settled = false;

  constructor(object: Object3D, baking: Later<unknown> | null = null, around: Box3 | null = null) {
    this.object = object;
    this.#baking = baking;
    this.#bounds = around ?? new Box3();
    if (!baking || baking.ready) this.#settle();
  }

  /** Shows it to somebody over there who sees as far as `sight`; its shadow reaches less far. */
  show(from: Vector3, sight: number, shade: number): void {
    if (!this.#settled) {
      if (this.#baking?.ready !== true && this.#bounds.distanceToPoint(from) >= sight) {
        this.object.visible = false;
        return;
      }
      this.#baking?.get();
      this.#settle();
    }
    const away = this.#bounds.distanceToPoint(from);
    this.object.visible = away < sight;
    if (this.#standIn) this.#standIn.visible = away < shade;
  }

  #settle(): void {
    this.#bounds = new Box3().setFromObject(this.object);
    this.#standIn = this.object.children.find(({ layers }) => !layers.isEnabled(0)) ?? null;
    this.#settled = true;
  }
}
