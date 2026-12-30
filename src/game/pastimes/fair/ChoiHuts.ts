import { MathUtils } from 'three';
import type { Spot } from '../../navigation/Spot';
import type { Stand } from '../group/Stand';
import type { ChoiHut } from './FairPlace';

const { lerp, smoothstep } = MathUtils;

/** Whoever sits in a hut sits so far before the middle of it, where they reach cards and mõ. */
export const SEAT = 0.04;
/** The ladder: it leans against the floor, and is so much wide; lengths from the middle of the hut. */
const LADDER = { foot: 1.52, head: 1.16, half: 0.5 } as const;
/** The steps up to chòi cái, which is not as high. */
const STEPS = { foot: 1.68, head: 1.24, half: 0.85 } as const;
/** They are broad: whoever goes up to the side of them has so much of it left there. */
const ABREAST = 0.45;
/** While one gets up into a hut: so much of the time to the ladder, and up it; then to one's seat. */
const REACHED = 0.1;
export const ON_LADDER = 0.68;
/** Up there one turns round, before one sits down. */
const TURNS = 0.74;
const SITS = 0.8;
/** Somebody who has made room stands beside the ladder: so far to the left of it, looking out. */
const BESIDE = -1.05;
const QUEUE = { aside: 0.62, ahead: 2.05 } as const;

export interface Place extends Spot {
  yaw: number;
}

/** Writes a spot in a hut: so far to the right of whoever looks out of it, and so far ahead. */
export function placeIn(hut: ChoiHut, aside: number, ahead: number, out: { x: number; z: number }) {
  const [sin, cos] = [Math.sin(hut.yaw), Math.cos(hut.yaw)];
  out.x = hut.x + cos * aside - sin * ahead;
  out.z = hut.z - sin * aside - cos * ahead;
}

/**
 * The huts of bài chòi, for those who climb up into them: how high one stands wherever one is, and
 * the way from the foot of a ladder to the seat over it.
 */
export class ChoiHuts {
  readonly huts: readonly ChoiHut[];
  readonly #band: ChoiHut;
  readonly #groundAt: (x: number, z: number) => number;

  constructor(huts: readonly ChoiHut[], band: ChoiHut, groundAt: (x: number, z: number) => number) {
    this.huts = huts;
    this.#band = band;
    this.#groundAt = groundAt;
  }

  /** How high the feet are of whoever is there: on the ground, on a ladder or on a floor. */
  heightAt(x: number, z: number): number {
    for (const hut of this.huts) {
      const level = levelIn(hut, LADDER, 0.95, x, z);
      if (level !== null) return this.#groundAt(hut.foot.x, hut.foot.z) + level;
    }
    const { foot } = this.#band;
    const level = levelIn(this.#band, STEPS, 1.6, x, z);
    return level === null ? this.#groundAt(x, z) : this.#groundAt(foot.x, foot.z) + level;
  }

  /** Where one waits on the ground beside the ladder of a hut, looking along with those in it. */
  besideOf(index: number): Stand {
    const hut = this.huts[index] ?? this.#band;
    const spot = { x: 0, z: 0 };
    placeIn(hut, BESIDE, Math.hypot(hut.foot.x - hut.x, hut.foot.z - hut.z) + 0.1, spot);
    return { ...spot, yaw: hut.yaw };
  }

  /** Where one stands before the ladder, with the face to it. */
  footOf(hut: ChoiHut): Stand {
    return { x: hut.foot.x, z: hut.foot.z, yaw: hut.yaw + Math.PI };
  }

  /** And where one waits until somebody else has come down it. */
  queueAt(hut: ChoiHut): Stand {
    const spot = { x: 0, z: 0 };
    placeIn(hut, QUEUE.aside, QUEUE.ahead, spot);
    return { ...spot, yaw: hut.yaw + Math.PI };
  }
}

/** How high it is over the ground in a hut and on the way up into it; null anywhere else. */
function levelIn(
  { x: hutX, z: hutZ, yaw, floor }: ChoiHut,
  { foot, head, half }: { readonly foot: number; readonly head: number; readonly half: number },
  wide: number,
  x: number,
  z: number,
): number | null {
  const [dx, dz] = [x - hutX, z - hutZ];
  if (Math.abs(dx) > 2 || Math.abs(dz) > 2) return null;
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const aside = Math.abs(cos * dx - sin * dz);
  const ahead = -sin * dx - cos * dz;
  if (ahead > foot || ahead < -head || aside > (ahead > head ? half : wide)) return null;
  return ahead <= head ? floor : (floor * (foot - ahead)) / (foot - head);
}

/** Somebody on their way up into a hut, or down from it: backwards, with their face to the ladder. */
export class Climb {
  /** From 0, before the ladder, to 1, in their seat. */
  share = 0;
  /** Whether they are to be up there. */
  up = false;

  step(dt: number, seconds: number): void {
    const by = dt / seconds;
    this.share = MathUtils.clamp(this.share + (this.up ? by : -by), 0, 1);
  }

  get seated(): boolean {
    return this.up && this.share === 1;
  }

  /** How far they have sat down, from 0 to 1. */
  get sits(): number {
    return smoothstep(this.share, SITS, 1);
  }

  /** Where they are by now; `aside` and `ahead` are where in the hut they sit. */
  at(hut: ChoiHut, out: Place, aside = 0, ahead = SEAT, steps = false): void {
    const { share } = this;
    const { foot, head } = steps ? STEPS : LADDER;
    const stands = Math.hypot(hut.foot.x - hut.x, hut.foot.z - hut.z);
    const in_ = smoothstep(share, ON_LADDER, 1);
    let along = lerp(stands, foot, Math.min(share / REACHED, 1));
    if (share > REACHED)
      along = lerp(foot, head, Math.min((share - REACHED) / (ON_LADDER - REACHED), 1));
    if (share > ON_LADDER) along = lerp(head, ahead, in_);
    placeIn(hut, aside * (steps ? lerp(ABREAST, 1, in_) : in_), along, out);
    out.yaw = hut.yaw + Math.PI * (1 - smoothstep(share, TURNS, 0.98));
  }

  /** How far up the ladder they are, from 0 to 1; null on the ground, and once they are up. */
  get rung(): number | null {
    const { share } = this;
    if (share <= REACHED * 0.5 || share >= TURNS + 0.06) return null;
    return Math.min((share - REACHED * 0.5) / (ON_LADDER - REACHED * 0.5), 1);
  }
}
