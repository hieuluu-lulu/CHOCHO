import { PALETTE } from '../../../data/palette';
import { SEAT_CONFIG } from '../../../data/pastimes';
import { createRandom } from '../../../utils/createRandom';
import type { WorldBuilder } from '../WorldBuilder';
import { Facets, ringOf } from './facets';
import { tube } from './shapes';
import { addParasol } from './streetLife';

/**
 * A place where people fish: the stool one sits down on in its middle, a cane that leans out over
 * the water in its forked stick on one side, and on the other a basket for the catch and a tin of
 * worms. The water lies towards -Z. All of it is small, and nobody bumps into it; only the pole of
 * the parasol, if it has one, is in the way.
 */
export function addFishingPlace(
  world: WorldBuilder,
  {
    x,
    z,
    yaw,
    seed,
    y = 0,
    shade,
  }: {
    readonly x: number;
    readonly z: number;
    readonly yaw: number;
    readonly seed: number;
    /** The floor it stands on. */
    readonly y?: number;
    /** Colour of its parasol, if it has one. */
    readonly shade?: string;
  },
): void {
  const random = createRandom(seed + 77);
  const side = seed % 2 === 0 ? 1 : -1;
  world.place({ x, y, z, yaw }, (prop) => {
    const [at, tip] = [side * 0.62, side * (0.7 + random() * 0.3)];
    // The fork, and the cane that lies in it.
    prop.shape(tube([at, 0, 0.1], [at, 0.42, 0.06], 0.022, 5), PALETTE.bambooOld);
    for (const lean of [-1, 1])
      prop.shape(
        tube([at, 0.4, 0.06], [at + lean * 0.07, 0.54, 0.05], 0.016, 4),
        PALETTE.bambooOld,
      );
    prop.shape(
      tube([at - side * 0.05, 0.2, 0.75], [tip, 1.25, -2], 0.024, 5, 0.008),
      PALETTE.bambooOld,
    );
    prop.shape(
      tube([tip, 1.25, -2], [tip + side * 0.05, 0.16, -2.25], 0.005, 3),
      PALETTE.wallWhite,
    );
    // The stool.
    const { height } = SEAT_CONFIG;
    prop.box(PALETTE.wood, 0.46, 0.05, 0.34, { y: height - 0.05 }, 'wood');
    for (const leg of [-1, 1])
      prop.box(PALETTE.woodDark, 0.05, height - 0.05, 0.3, { x: leg * 0.17 }, 'wood');
    prop.box(PALETTE.woodDark, 0.32, 0.05, 0.04, { y: 0.1 }, 'wood');
    // The basket, wider at its belly, with a dark mouth.
    const [foot, belly, rim] = [ringOf(8, 0.1, 0), ringOf(8, 0.15, 0.12), ringOf(8, 0.09, 0.24)];
    const basket = new Facets().band(foot, belly, [0, 0.12, 0]).band(belly, rim, [0, 0.12, 0]);
    prop.shape(basket.build(), PALETTE.straw, { x: side * -0.62, z: 0.1 });
    const mouth = new Facets().fan([0, 0.23, 0], rim, [0, 0, 0]);
    prop.shape(mouth.build(), PALETTE.woodDark, { x: side * -0.62, z: 0.1 });
    prop.cylinder(PALETTE.plasticRed, 0.06, 0.09, { x: side * -0.4, z: -0.28, sides: 8 });
    prop.cylinder(PALETTE.soil, 0.052, 0.012, { x: side * -0.4, y: 0.085, z: -0.28, sides: 8 });
    if (shade !== undefined) addParasol(prop, shade, { x: side * -0.95, z: 0 });
  });
}
