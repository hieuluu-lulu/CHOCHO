import { BufferGeometry, Group, MathUtils, Mesh, Points, Vector3 } from 'three';
import type { SpareLantern } from '../../pastimes/fair/LanternMaking';
import { CandleLight } from '../Story/lanternModels';
import { createGlowing, lanternShape } from './LanternShapes';

const LIGHT = { halo: 1.2, pool: 1.1 } as const;
/** How quickly one is put down, and is gone again. */
const RATE = 7;
const OVER_MAT = 0.012;

/** One of them, as it was put down. */
interface Stood {
  readonly spare: SpareLantern;
  readonly object: Group;
  shown: number;
}

/** Lanterns that the player made before, put down on the mat, lit, while they make another one. */
export class SpareLanterns {
  readonly object = new Group();
  readonly #cellophane = createGlowing();
  readonly #light = new CandleLight(LIGHT.halo);
  readonly #disc = CandleLight.disc(LIGHT.pool);
  readonly #dot = new BufferGeometry().setFromPoints([new Vector3()]);
  #stood: readonly Stood[] = [];

  constructor() {
    this.object.name = 'lanterns-put-down';
    this.#light.air.opacity = 0.8;
    this.#light.pool.opacity = 0.35;
  }

  /** `spares` are those that stand there now. */
  step(spares: readonly SpareLantern[], dt: number): void {
    for (const spare of spares)
      if (!this.#stood.some((one) => one.spare === spare)) this.#putDown(spare);
    if (this.#stood.length === 0) return;
    for (const one of this.#stood) {
      const stays = spares.includes(one.spare);
      one.shown = MathUtils.damp(one.shown, stays ? 1 : 0, RATE, dt);
      one.object.scale.setScalar(one.shown);
      if (!stays && one.shown < 0.03) this.object.remove(one.object);
    }
    this.#stood = this.#stood.filter(({ object }) => object.parent !== null);
  }

  dispose(): void {
    this.#cellophane.matcap?.dispose();
    for (const one of [this.#cellophane, this.#light, this.#disc, this.#dot]) one.dispose();
  }

  #putDown(spare: SpareLantern): void {
    const { shape, drop, foot } = lanternShape(spare.kind);
    const object = new Group();
    const lantern = new Mesh(shape, this.#cellophane);
    lantern.position.y = foot + drop;
    lantern.rotation.y = spare.yaw;
    const glow = new Points(this.#dot, this.#light.air);
    glow.position.y = foot;
    const pool = new Mesh(this.#disc, this.#light.pool);
    pool.position.y = OVER_MAT;
    object.position.set(spare.x, spare.floor, spare.z);
    object.add(lantern, glow, pool);
    object.scale.setScalar(0.03);
    this.object.add(object);
    this.#stood = [...this.#stood, { spare, object, shown: 0.03 }];
  }
}
