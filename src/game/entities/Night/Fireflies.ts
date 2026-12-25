import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  MathUtils,
  Points,
} from 'three';
import { createRandom } from '../../../utils/createRandom';
import { CandleLight } from '../Story/lanternModels';

/** So many fly within this distance of whoever walks there, in a square that goes along. */
const COUNT = 46;
const REACH = 17;
/** They come out once it is this dark, and all are there at the other. */
const DARK = { from: 1.45, full: 1.9 } as const;
const GREEN = '#D9FF6B';
const SIZE = 0.34;
const SEED = 77;

interface Fly {
  readonly x: number;
  readonly z: number;
  readonly height: number;
  readonly turn: number;
  readonly rate: number;
  /** The square of the land that it was last seen in, and how high the land is there. */
  cell: number;
  land: number;
}

/**
 * Đom đóm: fireflies over the grass at night. Each has its place in a pattern that repeats over
 * the whole land, so that they stay where they are while somebody walks among them. One draw, and
 * by day none.
 */
export class Fireflies {
  readonly object: Points;
  readonly #light = new CandleLight(SIZE, '#FFFFFF');
  readonly #landAt: (x: number, z: number) => number | null;
  readonly #flies: readonly Fly[];
  readonly #spots: BufferAttribute;
  readonly #colors: BufferAttribute;
  readonly #color = new Color(GREEN);
  #share = 0;

  /** `landAt` says how high the ground is at a spot; null where none of them fly. */
  constructor(landAt: (x: number, z: number) => number | null) {
    this.#landAt = landAt;
    const random = createRandom(SEED);
    this.#flies = Array.from({ length: COUNT }, () => ({
      x: random() * REACH * 2,
      z: random() * REACH * 2,
      height: 0.35 + random() * 1.5,
      turn: random() * Math.PI * 2,
      rate: 0.5 + random() * 0.6,
      cell: NaN,
      land: 0,
    }));
    this.#spots = new BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(DynamicDrawUsage);
    this.#colors = new BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(DynamicDrawUsage);
    const geometry = new BufferGeometry()
      .setAttribute('position', this.#spots)
      .setAttribute('color', this.#colors);
    const { air } = this.#light;
    air.vertexColors = true;
    air.blending = AdditiveBlending;
    this.object = new Points(geometry, air);
    this.object.name = 'fireflies';
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  setDusk(dusk: number): void {
    this.#share = MathUtils.smoothstep(dusk, DARK.from, DARK.full);
    this.object.visible = this.#share > 0;
  }

  /** Poses them around somebody for a point in simulation time, in seconds. */
  update(time: number, around: { readonly x: number; readonly z: number }): void {
    if (!this.object.visible) return;
    const span = REACH * 2;
    this.#flies.forEach((fly, index) => {
      // The copy of its place that is nearest.
      const column = Math.round((around.x - fly.x) / span);
      const row = Math.round((around.z - fly.z) / span);
      const [homeX, homeZ] = [fly.x + column * span, fly.z + row * span];
      const cell = column * 4096 + row;
      if (cell !== fly.cell) {
        fly.cell = cell;
        fly.land = this.#landAt(homeX, homeZ) ?? NaN;
      }
      const at = time * fly.rate + fly.turn;
      const lies = !Number.isNaN(fly.land);
      this.#spots.setXYZ(
        index,
        homeX + Math.sin(at) * 0.9 + Math.sin(at * 2.3) * 0.25,
        lies ? fly.land + fly.height + Math.sin(at * 1.7) * 0.22 : -50,
        homeZ + Math.cos(at * 0.8) * 0.9,
      );
      // On and off, and gone where the pattern ends.
      const edge = Math.max(Math.abs(homeX - around.x), Math.abs(homeZ - around.z)) / REACH;
      const glow = MathUtils.smoothstep(Math.sin(time * 1.9 * fly.rate + fly.turn * 3), -0.2, 0.7);
      const light = glow * this.#share * (1 - MathUtils.smoothstep(edge, 0.75, 1));
      const { r, g, b } = this.#color;
      this.#colors.setXYZ(index, r * light, g * light, b * light);
    });
    this.#spots.needsUpdate = true;
    this.#colors.needsUpdate = true;
  }

  dispose(): void {
    this.#light.dispose();
  }
}
