import { Color, MathUtils, type Vector3 } from 'three';
import type { CameraPose } from '../../../shared/photo';
import { PHOTO_CONFIG, PHOTO_FLASH as CONFIG } from '../../data/photo';

/** What the colours of somebody who is there are multiplied by. */
export type LightAt = (spot: Readonly<Vector3>) => Color;

/**
 * The flash as it is to be seen on a picture: whoever stands before the lens after dark is well
 * lit, and whoever is farther away less so. It is no lamp of the scene, for which every material
 * would have to be made anew in the middle of the play.
 */
export class PhotoFlash {
  readonly #light = new Color();
  #pose: CameraPose | null = null;
  #lamps: LightAt | null = null;
  #gain = 0;

  /** For a picture from there. `dusk` runs from 0 by day over 1 in the golden hour to 2 at night. */
  from(pose: CameraPose, dusk: number, lamps: LightAt): LightAt {
    [this.#pose, this.#lamps] = [pose, lamps];
    this.#gain = CONFIG.gain * MathUtils.smoothstep(dusk, 0.6, 2);
    return this.#at;
  }

  readonly #at: LightAt = (spot) => {
    const [pose, light] = [this.#pose, this.#light];
    if (this.#lamps) light.copy(this.#lamps(spot));
    if (!pose) return light;
    const away = Math.hypot(spot.x - pose.x, spot.y - pose.y - PHOTO_CONFIG.lens, spot.z - pose.z);
    const share = 1 - MathUtils.smoothstep(away, CONFIG.full, CONFIG.reach);
    return light.multiplyScalar(1 + this.#gain * share);
  };
}
