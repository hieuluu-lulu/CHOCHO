import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { tube } from './shapes';

const DECK = 0.12;
/** How far a rail stands above the deck, unless told otherwise. */
const RAIL_HEIGHT = 0.95;
const RAIL_DEPTH = 0.12;
/** The poles of the deck lie across it, this far apart. */
const POLE = 0.17;
const TRESTLE = 2.2;

/**
 * Cầu tre: a bamboo bridge along X, its deck of poles `top` above the ground it is placed on, with
 * a rail on either side. Low enough to jump over, for whoever would rather get wet.
 */
export function addBambooBridge(
  world: WorldBuilder,
  {
    length,
    width,
    top,
    rail = RAIL_HEIGHT,
    ...origin
  }: Offset & {
    readonly length: number;
    readonly width: number;
    readonly top: number;
    readonly rail?: number;
  },
): void {
  world.place(origin, (prop) => {
    const [half, side] = [length / 2, width / 2];
    prop.solidBox(length, DECK * 2, width, { y: top - DECK * 2 });
    const poles = Math.round(length / POLE);
    for (let index = 0; index <= poles; index += 1) {
      const x = -half + (index * length) / poles;
      const reach = side + 0.06 + (index % 3) * 0.05;
      const color = index % 4 === 1 ? PALETTE.bamboo : PALETTE.bambooOld;
      const y = top - DECK / 2;
      prop.shape(tube([x, y, -reach], [x, y, reach], DECK / 2, 5), color);
    }
    for (const z of [-side + 0.2, side - 0.2]) {
      const y = top - DECK * 1.4;
      prop.shape(tube([-half, y, z], [half, y, z], 0.07, 5), PALETTE.woodDark);
    }

    const posts = Math.max(2, Math.round(length / TRESTLE) + 1);
    for (const z of [-side, side]) {
      const out = Math.sign(z) * 0.35;
      for (let index = 0; index < posts; index += 1) {
        const x = -half + (index * length) / (posts - 1);
        const post = tube([x, -0.6, z + out], [x, top + rail, z], 0.05, 5);
        prop.shape(post, PALETTE.bamboo);
      }
      for (const [height, radius] of [
        [rail - 0.06, 0.045],
        [rail * 0.5, 0.032],
      ] as const) {
        const y = top + height;
        prop.shape(tube([-half - 0.2, y, z], [half + 0.2, y, z], radius, 5), PALETTE.bambooOld);
      }
      prop.solidBox(length + 0.3, rail + DECK, RAIL_DEPTH, { y: top - DECK, z });
    }
  });
}
