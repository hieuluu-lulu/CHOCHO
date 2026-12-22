import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { tube } from './shapes';

const HEIGHT = 1;
const DEPTH = 0.3;

/**
 * Two bamboo poles across a road, resting in crossed stakes, with a red rag tied to the middle:
 * the way a village closes a road. `width` is the length of the poles, along X. It is low enough
 * to be jumped onto, so whatever must not be reached needs something else behind it.
 */
export function addPoleBarrier(
  world: WorldBuilder,
  { width, ...origin }: Offset & { readonly width: number },
): void {
  world.place(origin, (prop) => {
    prop.solidBox(width, HEIGHT, DEPTH);
    const half = width / 2;
    prop.shape(tube([-half, 0.9, 0], [half, 0.9, 0], 0.06, 6), PALETTE.bambooOld);
    prop.shape(tube([-half + 0.2, 0.48, 0], [half - 0.2, 0.48, 0], 0.045, 6), PALETTE.bamboo);

    const trestles = Math.max(2, Math.round(width / 2.4) + 1);
    for (let index = 0; index < trestles; index += 1) {
      const x = -half + 0.35 + (index * (width - 0.7)) / (trestles - 1);
      for (const lean of [-1, 1]) {
        const stake = tube([x, 0, lean * 0.14], [x, HEIGHT, -lean * 0.1], 0.035, 5);
        prop.shape(stake, PALETTE.bamboo);
      }
    }
    prop.box(PALETTE.paperRed, 0.46, 0.3, 0.02, { y: 0.56 });
  });
}
