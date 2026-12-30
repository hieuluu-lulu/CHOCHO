import type { Spot } from './Spot';

/** Where somebody on the way is, and which way it goes on from there: 0 looks along -Z. */
export interface Footing {
  x: number;
  z: number;
  yaw: number;
}

/** A way that somebody goes from one end to the other, on foot: a line of corners. */
export class Footway {
  readonly length: number;
  readonly #corners: readonly Spot[];
  /** How far along each corner is. */
  readonly #along: readonly number[];
  /** The stretch that was asked for last: whoever walks is on it still, or on the next one. */
  #at = 0;

  constructor(corners: readonly Spot[]) {
    this.#corners = corners;
    let sum = 0;
    this.#along = corners.map(({ x, z }, index) => {
      const before = corners[index - 1];
      if (before) sum += Math.hypot(x - before.x, z - before.z);
      return sum;
    });
    this.length = sum;
  }

  get corners(): readonly Spot[] {
    return this.#corners;
  }

  /** The corners that are still to come after so many meters. */
  after(meters: number): readonly Spot[] {
    return this.#corners.filter((_, index) => (this.#along[index] ?? 0) > meters);
  }

  /** So many meters from its beginning; before that, or past its end, at the end in question. */
  at(meters: number, out: Footing): void {
    const along = this.#along;
    const last = Math.max(along.length - 2, 0);
    while (this.#at > 0 && (along[this.#at] ?? 0) > meters) this.#at -= 1;
    while (this.#at < last && (along[this.#at + 1] ?? 0) <= meters) this.#at += 1;
    const [from, to] = [this.#corners[this.#at], this.#corners[this.#at + 1]];
    if (!from) return;
    if (!to) {
      [out.x, out.z] = [from.x, from.z];
      return;
    }
    const [begins, ends] = [along[this.#at] ?? 0, along[this.#at + 1] ?? 0];
    const share = ends > begins ? Math.min(Math.max((meters - begins) / (ends - begins), 0), 1) : 1;
    out.x = from.x + (to.x - from.x) * share;
    out.z = from.z + (to.z - from.z) * share;
    if (ends > begins) out.yaw = Math.atan2(from.x - to.x, from.z - to.z);
  }
}
