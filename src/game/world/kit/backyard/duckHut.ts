import { PALETTE } from '../../../../data/palette';
import { createRandom } from '../../../../utils/createRandom';
import { Leaves } from '../../foliage/Leaves';
import type { Offset, WorldBuilder } from '../../WorldBuilder';
import { mottle } from '../../weathering';
import { addCulm, addTie } from '../bambooWork';
import { Facets } from '../facets';
import { blockUp } from '../homeFurniture';
import { shaded } from '../loft';
import type { Point } from '../shapes';
import { addThatch } from '../thatch';
import { addStrawBed, addStrawNest, closeWithStraw, hangFromEdges, HOLLOW } from './straw';

/** The hut from above, its opening towards -Z, and the hollow in its straw. */
export const DUCK_HUT = {
  width: 1.1,
  depth: 1.1,
  eaves: 0.1,
  rise: 0.92,
  nest: { y: 0.12, z: -0.06, radius: 0.38 },
} as const;

/**
 * Lều vịt: two slopes of thatch that lean against one another, closed at the back, with a floor of
 * straw for the ducks to sleep and to lay on. A grown person would have to crawl into it.
 */
export function addDuckHut(world: WorldBuilder, origin: Offset): void {
  const { width, depth, eaves, rise, nest } = DUCK_HUT;
  world.place(origin, (prop) => {
    const [halfX, halfZ] = [width / 2, depth / 2];
    blockUp(prop, width, eaves + rise, depth);
    const plan = {
      ...{ minX: -halfZ - 0.06, maxX: halfZ + 0.1, halfZ: halfX + 0.06, rise },
      ridge: [-halfZ - 0.06, halfZ + 0.1] as const,
    };
    // Its ridge runs from the back to the front.
    const inside = { y: eaves, yaw: Math.PI / 2 };
    addThatch(prop, plan, inside, { hollow: true, large: 0.72, hang: 0.07 });
    const random = createRandom(31);
    const straw = new Leaves();
    hangFromEdges(straw, plan, { x: plan.maxX, out: 1 }, random);
    hangFromEdges(straw, plan, { x: plan.minX, out: -1 }, random);
    closeWithStraw(straw, { halfZ: halfX, rise }, { x: 0.02 - halfZ, out: -1 }, random);
    prop.sheet(straw.build(), PALETTE.straw, inside);

    const front = -halfZ - 0.05;
    const top = eaves + rise;
    // Two pairs of culms, crossed and tied over the ridge.
    for (const z of [front, halfZ]) {
      for (const side of [-1, 1]) {
        const foot: Point = [side * (halfX + 0.02), 0, z];
        addCulm(prop, foot, [side * -0.09, top + 0.16, z + side * 0.02], 0.026);
      }
      addTie(prop, [0, top + 0.02, z], 0.05, 'z');
    }
    const back = new Facets().triangle(
      [-halfX, 0.02, halfZ - 0.04],
      [halfX, 0.02, halfZ - 0.04],
      [0, top - 0.02, halfZ - 0.04],
      [0, 0.3, 4],
    );
    back.triangle(
      [-halfX, 0.02, halfZ - 0.02],
      [halfX, 0.02, halfZ - 0.02],
      [0, top - 0.02, halfZ - 0.02],
      [0, 0.3, -4],
    );
    const dim = ({ x, y }: { x: number; y: number }): number => 0.5 + mottle(x * 9, y * 9) * 0.22;
    prop.shape(shaded(back.build(), dim), PALETTE.thatch);
    // A low board keeps the straw in.
    prop.box(PALETTE.bark, width - 0.16, 0.07, 0.03, { z: -halfZ + 0.06 }, 'wood');
    // Loose straw all over the floor, and in the middle of it what they have turned into a nest.
    addStrawBed(prop, {
      z: -0.02,
      halfX: halfX - 0.04,
      halfZ: halfZ - 0.02,
      height: 0.07,
      seed: 5,
    });
    const { radius } = nest;
    addStrawNest(prop, {
      ...{ z: nest.z, halfX: radius, halfZ: radius * 0.94, height: nest.y / HOLLOW, seed: 11 },
    });
  });
}
