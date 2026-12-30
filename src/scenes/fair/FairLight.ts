import { Color, MathUtils } from 'three';
import type { Spot } from '../../game/navigation/Spot';
import type { Bounds } from '../../game/physics/CollisionWorld';

/** By night, under all those lanterns; and with nothing but the one in one's own hand. */
const LIT = new Color().setRGB(2.75, 1.95, 1.12);
const ALONE = new Color().setRGB(1.75, 1.4, 1.02);
/** So far outside the ground there is nothing left of its light. */
const FADES = 7;
/** The lanterns are lit in the golden hour, but nobody needs them before it is dark. */
const DUSK = { from: 0.7, full: 1.9 } as const;

/**
 * What the colours of people are multiplied by at the fair. The lanterns are painted, as all light
 * of the village is, and people who stand under them would be as blue as the night otherwise.
 */
export class FairLight {
  readonly #ground: Bounds;
  readonly #out = new Color();
  #dark = 0;

  constructor(ground: Bounds) {
    this.#ground = ground;
  }

  setDusk(dusk: number): void {
    this.#dark = MathUtils.smoothstep(dusk, DUSK.from, DUSK.full);
  }

  /**
   * At a spot, or null where nothing is to be seen of it; the same object every time. Whoever
   * carries a lantern has some light with them wherever they go.
   */
  at({ x, z }: Spot, carries = false): Color | null {
    const { minX, maxX, minZ, maxZ } = this.#ground;
    const away = Math.hypot(Math.max(minX - x, x - maxX, 0), Math.max(minZ - z, z - maxZ, 0));
    const near = this.#dark * (1 - MathUtils.smoothstep(away, 0, FADES));
    if (near <= 0 && !carries) return null;
    const out = this.#out.setRGB(1, 1, 1);
    if (carries) out.lerp(ALONE, this.#dark);
    return out.lerp(LIT, near);
  }
}
