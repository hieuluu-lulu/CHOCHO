import { Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import type { Point } from './shapes';
import { seedAt } from './variation';

/** No twig hangs lower than this. */
const FLOOR = 2.3;
const TIERS = 13;
const TWIGS = 5;

/**
 * Cây phi lao: the casuarina that is planted against the wind on every coast. A straight thin
 * trunk, and all the way up it tiers of twigs whose needles hang down like hair.
 */
export function addCasuarina(
  world: WorldBuilder,
  {
    height = 8,
    solid = false,
    ...origin
  }: Offset & { readonly height?: number; readonly solid?: boolean },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, height));
  world.place({ ...origin, yaw: random() * Math.PI * 2 }, (prop) => {
    if (solid) prop.solidCylinder(0.17, 2.6);
    const sway = 0.2 + random() * 0.35;
    const spot = (share: number): Point => [
      Math.sin(share * 1.7) * sway,
      height * share,
      Math.sin(share * 2.6) * sway * 0.5,
    ];
    prop.sheet(
      bough([0, 0.06, 0.35, 0.7, 1].map(spot), [0.17, 0.12, 0.1, 0.06, 0.02], { sides: 7 }),
      PALETTE.bark,
    );
    const needles = new Leaves();
    for (let tier = 0; tier < TIERS; tier += 1) {
      const up = tier / (TIERS - 1);
      const [x, y, z] = spot(0.34 + up * 0.66);
      // Broadest a third of the way up its crown, and drawn out to a point.
      const reach = (up < 0.3 ? 1.05 + up : 1.35 - (up - 0.3) * 1.75) * (0.85 + random() * 0.3);
      const twigs = up > 0.8 ? 3 : TWIGS;
      for (let twig = 0; twig < twigs; twig += 1) {
        const angle = (twig / twigs) * Math.PI * 2 + tier * 1.1 + random() * 0.7;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const half = 0.2 + reach * (0.42 + random() * 0.16);
        const drop = 0.4 + reach * 0.24 + random() * 0.2;
        const out = reach * (0.42 + random() * 0.3);
        // Its twigs climb outwards in the crown and nod at the tips, no two alike.
        const climb = 0.12 + (random() - 0.35) * 0.75;
        const middle = new Vector3(
          x + cos * out,
          Math.max(y - drop * 0.62 + random() * 0.3, FLOOR + drop + half * Math.abs(climb)),
          z + sin * out,
        );
        const aside = (random() - 0.5) * 1.3;
        const shade = 0.72 + up * 0.42 + random() * 0.26;
        needles.card(
          CELLS.strands,
          middle,
          new Vector3(cos - sin * aside, climb, sin + cos * aside).normalize().multiplyScalar(half),
          new Vector3(-cos * 0.2 * drop, drop, -sin * 0.2 * drop),
          new Vector3(cos, 0.7, sin).normalize(),
          { shade, warm: 0.02 },
          { shade: shade * 1.2, warm: 0.08 },
        );
      }
    }
    prop.sheet(needles.build(), PALETTE.needle);
  });
}
