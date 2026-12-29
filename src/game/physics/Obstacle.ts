import type { Solid } from './Solid';

type Body = { -readonly [Key in keyof Solid]: Solid[Key] };

/** Where it is while it is in nobody's way: far below everything there is. */
const NOWHERE = -500;

/**
 * Something solid that comes and goes: somebody who stands there by day, or the door of a house
 * that nobody lives in. The solid stays the same object, so a world that has it knows at once.
 */
export class Obstacle {
  readonly solid: Solid;
  readonly #body: Body;
  #stands: boolean;

  constructor(solid: Solid, stands = true) {
    this.#body = { ...solid };
    this.solid = this.#body as Solid;
    this.#stands = true;
    this.stands = stands;
  }

  /** Whether it is in the way. */
  get stands(): boolean {
    return this.#stands;
  }

  set stands(stands: boolean) {
    if (stands === this.#stands) return;
    this.#stands = stands;
    const by = stands ? -NOWHERE : NOWHERE;
    this.#body.minY += by;
    this.#body.maxY += by;
  }
}
