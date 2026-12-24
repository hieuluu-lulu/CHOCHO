import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import type { RoofPlan } from './countryParts';
import { tube } from './shapes';
import { addThatch } from './thatch';

const FLOOR = 0.9;
const EAVE = 2.75;
const HALF = { x: 1.2, z: 1 } as const;

/**
 * Chòi canh: the hut from which the ducks and the ripe rice are watched. A platform of bamboo on
 * four posts under a thatched roof, open all round; one can jump up and sit in the shade.
 */
export function addFieldHut(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(HALF.x * 2, FLOOR, HALF.z * 2);
    const plan: RoofPlan = {
      minX: -HALF.x - 0.45,
      maxX: HALF.x + 0.45,
      halfZ: HALF.z + 0.45,
      rise: 0.95,
      ridge: [-0.8, 0.8],
    };
    const top = EAVE + addThatch(prop, plan, { y: EAVE }, { hang: 0.2 });
    prop.solidBox(HALF.x * 2 + 0.9, top - EAVE, HALF.z * 2 + 0.9, { y: EAVE });
    for (const x of [-HALF.x + 0.06, HALF.x - 0.06]) {
      for (const z of [-HALF.z + 0.06, HALF.z - 0.06]) {
        prop.shape(tube([x, -0.4, z], [x, EAVE + 0.1, z], 0.06, 6), PALETTE.bambooOld);
        prop.solidCylinder(0.07, EAVE - FLOOR, { x, y: FLOOR, z });
      }
    }
    for (let z = -HALF.z + 0.08; z < HALF.z; z += 0.16) {
      const slat = tube([-HALF.x, FLOOR - 0.05, z], [HALF.x, FLOOR - 0.05, z], 0.055, 5);
      prop.shape(slat, z > 0.2 ? PALETTE.bamboo : PALETTE.bambooOld);
    }
    // A ladder of two rungs, and a mat to sit on.
    for (const side of [-0.28, 0.28]) {
      const pole = tube([side, 0, -HALF.z - 0.4], [side, FLOOR + 0.1, -HALF.z], 0.035, 5);
      prop.shape(pole, PALETTE.bamboo);
    }
    for (const share of [0.35, 0.7]) {
      const [y, z] = [FLOOR * share, -HALF.z - 0.4 * (1 - share)];
      prop.shape(tube([-0.32, y, z], [0.32, y, z], 0.03, 5), PALETTE.bamboo);
    }
    prop.box(PALETTE.warningOrange, 1.2, 0.02, 1.1, { x: 0.3, y: FLOOR + 0.005 });
  });
}
