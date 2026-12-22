import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { tube } from './shapes';

const LENGTH = 1.9;
const WIDTH = 0.85;
const HEIGHT = 0.42;
const FRAME = 0.36;
const SLATS = 5;

/**
 * Chõng tre: a bamboo day bed to sit or nap on, its long side along X. Low enough to jump onto.
 */
export function addBambooBed(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(LENGTH, HEIGHT, WIDTH);

    const [legX, legZ] = [LENGTH / 2 - 0.07, WIDTH / 2 - 0.065];
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const leg = tube(
          [end * legX, 0, side * legZ],
          [end * legX, HEIGHT - 0.02, side * legZ],
          0.04,
        );
        prop.shape(leg, PALETTE.bambooOld);
      }
      const z = side * legZ;
      prop.shape(tube([-LENGTH / 2, FRAME, z], [LENGTH / 2, FRAME, z], 0.035), PALETTE.bamboo);
      prop.shape(tube([-legX, 0.14, z], [legX, 0.14, z], 0.025, 4), PALETTE.bamboo);
      const x = side * legX;
      prop.shape(tube([x, FRAME, -WIDTH / 2], [x, FRAME, WIDTH / 2], 0.035), PALETTE.bamboo);
    }

    const slat = (WIDTH - 0.1) / SLATS;
    for (let i = 0; i < SLATS; i += 1) {
      const z = (i - (SLATS - 1) / 2) * slat;
      const color = i % 2 === 0 ? PALETTE.bambooOld : PALETTE.straw;
      prop.box(color, LENGTH - 0.06, 0.03, slat - 0.02, { y: HEIGHT - 0.03, z });
    }
  });
}
