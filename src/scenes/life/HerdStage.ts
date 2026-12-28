import { Group } from 'three';
import { HERD_CONFIG as CONFIG } from '../../data/herd';
import { DustPuffs } from '../../game/entities/Effects/DustPuffs';
import type { Buffalo } from '../../game/entities/Fauna/Buffalo';
import type { Foe } from '../../game/entities/Fauna/Charge';
import type { Tool } from '../../game/entities/Player/HandTools';
import type { Spot } from '../../game/navigation/Spot';
import type { OnPastime } from '../../game/pastimes/Pastime';
import { Taunting } from '../../game/pastimes/Taunting';
import { createRandom } from '../../utils/createRandom';
import type { LifePart } from './LifePart';

/** Fixes how the earth flies. */
const HERD_SEED = 47;
/** Earth and grass, scraped up by a hoof and thrown back at a gallop. */
const EARTH = '#A9925A';
const SCRAPED = { count: 3, size: 0.16, ahead: 0.75 } as const;
const GALLOPED = { count: 2, size: 0.24, behind: 1, every: 0.16 } as const;
const TOSSED = { count: 9, size: 0.34 } as const;

export interface HerdStageSources {
  readonly herd: readonly Buffalo[];
  readonly foe: Foe;
  readonly emit: OnPastime;
  /** Off the player flies, that way. */
  readonly onToss: (yaw: number) => void;
  /** Whoever minds the herd may have seen that. */
  readonly onTeased: (spot: Spot) => void;
}

/** Chọc trâu, chọc bò, in a scene: the red cloth, and the earth that flies under the hooves. */
export class HerdStage implements LifePart {
  readonly object = new Group();
  readonly pastimes: readonly [Taunting];
  readonly #dust = new DustPuffs(createRandom(HERD_SEED), EARTH);
  #scrapes = 0;
  #untilPuff = 0;

  constructor({ herd, foe, emit, onToss, onTeased }: HerdStageSources) {
    this.pastimes = [
      new Taunting({
        ...{ herd, foe, emit },
        onToss: ({ y, yaw }) => {
          this.#dust.burst(foe.x, y, foe.z, TOSSED.count, TOSSED.size);
          onToss(yaw);
        },
        onEnd: () => {
          onTeased(foe);
        },
      }),
    ];
    this.object.name = 'herd';
    this.object.add(this.#dust.object);
  }

  /** What the player has in their hand for it. */
  get tool(): Tool | null {
    return this.pastimes[0].waving ? 'cloth' : null;
  }

  step(dt: number): void {
    this.#dust.step(dt);
    const animal = this.pastimes[0].animal;
    const charge = animal?.charge;
    if (!animal || !charge) {
      this.#scrapes = 0;
      return;
    }
    const { x, y, z, yaw, scale } = animal.body;
    const [aheadX, aheadZ] = [-Math.sin(yaw) * scale, -Math.cos(yaw) * scale];
    if (charge.phase === 'warns') {
      const scrapes = Math.floor(charge.clock / CONFIG.scrape + 0.2);
      if (scrapes <= this.#scrapes) return;
      this.#scrapes = scrapes;
      const { ahead, count, size } = SCRAPED;
      this.#dust.burst(x + aheadX * ahead, y, z + aheadZ * ahead, count, size);
    } else if (charge.phase === 'runs') {
      this.#untilPuff -= dt;
      if (this.#untilPuff > 0) return;
      const { behind, every, count, size } = GALLOPED;
      this.#untilPuff = every;
      this.#dust.burst(x - aheadX * behind, y, z - aheadZ * behind, count, size);
    }
  }

  update(): void {
    this.#dust.update();
  }

  cull(): void {
    // The animals are drawn with all the others.
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { animal } = this.pastimes[0];
    info['herd.phase'] = animal?.charge?.phase ?? '';
  }

  reset(): void {
    this.#scrapes = 0;
  }

  dispose(): void {
    // Everything here goes with the scene.
  }
}
