import { BoxGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { applyBoxUv } from '../surfaces';
import { mottle } from '../weathering';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { shaded, skin } from './loft';
import { seedAt } from './variation';

const BRICK = { long: 0.22, high: 0.075, wide: 0.105 } as const;
/** Bricks are piled in lifts of a few courses, and no lift sits quite on the one below. */
const LIFT = 0.24;

/** A stack of fresh bricks, low enough to climb, or taller than anybody jumps. */
export function addBrickStack(
  world: WorldBuilder,
  {
    length = 2.2,
    tall = false,
    ...origin
  }: Offset & { readonly length?: number; readonly tall?: boolean },
): void {
  const height = tall ? 2.45 : 0.95;
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, length));
  const askew = (most: number): number => (random() - 0.5) * 2 * most;
  world.place(origin, (prop) => {
    prop.solidBox(length, height, 1);
    const lifts = Math.round(height / LIFT);
    for (let lift = 0; lift < lifts; lift += 1) {
      const high = height / lifts;
      const body = new BoxGeometry(length - 0.06 + askew(0.05), high, 0.95 + askew(0.03));
      body.translate(askew(0.03), high * (lift + 0.5), askew(0.02));
      applyBoxUv(body, 'brick');
      const tone = 0.95 + askew(0.1) - (lift === 0 ? 0.14 : 0);
      prop.shape(
        // Dark in the joint between two lifts.
        shaded(body, ({ y }) => (y < high * (lift + 0.5) ? tone * 0.82 : tone * 1.06)),
        PALETTE.white,
        { yaw: askew(0.012) },
        'brick',
      );
    }
    // The last ones lie about on top, waiting to be carried off.
    const loose = Math.round(length * 7);
    for (let index = 0; index < loose; index += 1) {
      const brick = new BoxGeometry(BRICK.long, BRICK.high, BRICK.wide);
      const tone = 0.8 + random() * 0.4;
      prop.shape(
        shaded(brick, () => tone),
        random() < 0.4 ? PALETTE.roofTerracotta : PALETTE.brick,
        {
          x: askew(length / 2 - 0.18),
          y: height + BRICK.high / 2,
          z: askew(0.38),
          yaw: random() < 0.7 ? askew(0.12) : askew(1.4),
        },
      );
    }
  });
}

/** Outline of a heap that has run down as far as it goes: share of its radius, share of its height. */
const HEAP = [
  [1.08, -0.06],
  [0.98, 0.05],
  [0.8, 0.25],
  [0.6, 0.5],
  [0.38, 0.76],
  [0.18, 0.94],
  [0, 1],
] as const;
const HEAP_SIDES = 22;

/** A heap of rice husks to fire the kiln with: soft, and in nobody's way. */
export function addHuskHeap(
  world: WorldBuilder,
  { radius = 1.6, ...origin }: Offset & { readonly radius?: number },
): void {
  const seed = seedAt(origin.x ?? 0, origin.z ?? 0, radius) % 97;
  const height = radius * 0.46;
  world.place(origin, (prop) => {
    const grid = HEAP.map(([out, up]) =>
      Array.from({ length: HEAP_SIDES + 1 }, (_, side) => {
        const angle = ((side % HEAP_SIDES) / HEAP_SIDES) * Math.PI * 2;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        // Runnels where somebody has dug a basketful out of it.
        const lump = 0.84 + mottle(cos * 1.7 + seed, sin * 1.7 + out) * 0.32;
        return new Vector3(
          cos * radius * out * lump + (1 - out) * 0.12,
          height * up * (0.94 + mottle(cos * 2 + seed, sin * 2 + 7) * 0.12 * out),
          sin * radius * out * lump,
        );
      }),
    );
    const heap = skin(
      grid,
      HEAP.map(([, up]) => up),
    );
    applyBoxUv(heap, 'plaster');
    prop.shape(
      shaded(heap, ({ x, y, z }) => {
        const tone = 0.82 + (y / height) * 0.2 + mottle(x * 4 + seed, z * 4) * 0.22;
        return [tone * 1.06, tone, tone * 0.86];
      }),
      PALETTE.thatch,
      {},
      'plaster',
    );
  });
}
