import { MathUtils, Vector3 } from 'three';
import type { TableSight } from '../game/camera/TableSight';
import type { Spot } from '../game/navigation/Spot';
import type { CakeWrapping } from '../game/pastimes/tet/CakeWrapping';

/** The cake lies so far in front of whoever wraps it. */
const AHEAD = 0.44;
/**
 * It is looked at from beside them and from under the brim of their hat, on the side from which the
 * pot is seen beyond it.
 */
const ASIDE = 1.5;
const OVER_CAKE = { pitch: 0.56, lift: -1.02 } as const;
/** As it flies, and until the next one is begun, the camera looks up to the pot. */
const OVER_POT = { pitch: 0.36, lift: -0.55, share: 0.42 } as const;

/** What one sees of a bánh chưng while one wraps it: the leaves, both hands, and then the pot. */
export class CakeSight {
  readonly #cake: CakeWrapping;
  readonly #pot: Spot;
  readonly #middle = new Vector3();

  constructor(cake: CakeWrapping, pot: Spot) {
    this.#cake = cake;
    this.#pot = pot;
  }

  /** For the camera; null while nobody sits at the mat. */
  get now(): TableSight | null {
    const { place, laid, total, line } = this.#cake;
    if (!place) return null;
    const { x, z, yaw, floor = 0 } = place;
    const middle = this.#middle.set(x - Math.sin(yaw) * AHEAD, floor, z - Math.cos(yaw) * AHEAD);
    const [dx, dz] = [this.#pot.x - middle.x, this.#pot.z - middle.z];
    if (laid === total || line === 'made') {
      middle.x += dx * OVER_POT.share;
      middle.z += dz * OVER_POT.share;
      const { pitch, lift } = OVER_POT;
      return { middle, yaw: Math.atan2(-dx, -dz), pitch, lift };
    }
    // To the left or to the right of them, whichever is on the way round to the pot.
    const side = MathUtils.euclideanModulo(Math.atan2(-dx, -dz) - yaw, Math.PI * 2) < Math.PI;
    return { middle, yaw: yaw + (side ? ASIDE : -ASIDE), ...OVER_CAKE };
  }
}
