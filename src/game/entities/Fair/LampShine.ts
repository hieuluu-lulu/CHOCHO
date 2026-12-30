import { BufferGeometry, Float32BufferAttribute, MathUtils, Points } from 'three';
import type { Hanging } from '../../world/kit/lanternLine';
import { CandleLight } from '../Story/lanternModels';

const LIT = { from: 0.5, full: 1.05 } as const;
const SHINE = { size: 5, color: '#FF9A42', by: 0.95 } as const;

/**
 * The warm air round the lamps of the fair, wide and faint, so that a hut looks lit from inside and
 * not only its lamp. It is painted like all light of the village, and lights nothing.
 */
export class LampShine {
  readonly object: Points;
  readonly #light = new CandleLight(SHINE.size, SHINE.color);

  constructor(spots: readonly Hanging[]) {
    const air = new BufferGeometry().setAttribute(
      'position',
      new Float32BufferAttribute(
        spots.flatMap(({ x, y, z }) => [x, y, z]),
        3,
      ),
    );
    this.#light.air.fog = true;
    this.object = new Points(air, this.#light.air);
    this.object.name = 'lamp-shine';
    this.object.frustumCulled = false;
    this.setDusk(0);
  }

  /** 0 is late morning, 1 the evening, 2 the night. */
  setDusk(dusk: number): void {
    const lit = MathUtils.smoothstep(dusk, LIT.from, LIT.full);
    this.#light.air.opacity = lit * SHINE.by;
    this.object.visible = lit > 0;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.#light.dispose();
  }
}
