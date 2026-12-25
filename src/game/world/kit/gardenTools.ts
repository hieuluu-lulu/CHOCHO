import { IcosahedronGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { shaded } from './loft';
import { turned } from './shapes';
import { addPumpkin } from './vegetables';

export type Harvest = 'cabbage' | 'tomato' | 'pumpkin';

const BASKET = { radius: 0.34, height: 0.3 } as const;
const WEAVES = 12;

/** Rổ rau: a wide woven basket at the side of the way, heaped with what was picked this morning. */
export function addHarvestBasket(
  world: WorldBuilder,
  { load, seed = 1, ...origin }: Offset & { readonly load: Harvest; readonly seed?: number },
): void {
  const random = createRandom(seed);
  world.place(origin, (prop) => {
    const { radius, height } = BASKET;
    prop.solidCylinder(radius, height);
    const weave = turned(
      [
        [0, 0],
        [radius * 0.68, 0.005],
        [radius * 0.86, height * 0.4],
        [radius, height],
        [radius * 0.94, height],
        [radius * 0.8, height * 0.62],
        [0, height * 0.62],
      ],
      WEAVES,
    );
    prop.shape(
      shaded(weave, ({ y }) => 0.84 + 0.16 * Math.cos(y * 95)),
      PALETTE.straw,
    );
    prop.shape(
      new TorusGeometry(radius * 0.98, 0.018, 4, WEAVES).rotateX(Math.PI / 2),
      PALETTE.strawShade,
      { y: height },
    );
    if (load === 'pumpkin') {
      addPumpkin(prop, [-0.11, height * 0.66, 0.06], 0.17, 0.4);
      addPumpkin(prop, [0.14, height * 0.68, -0.05], 0.15, 1.7);
      return;
    }
    const [size, color, count] =
      load === 'cabbage' ? ([0.125, '#B9D592', 8] as const) : ([0.05, '#D93A26', 34] as const);
    for (let index = 0; index < count; index += 1) {
      // A heap: the first ones out to the rim, the last ones on top of them.
      const share = index / count;
      const out = (radius - size) * Math.sqrt(1 - share) * 0.96;
      const angle = index * 2.4;
      const ball = shaded(
        new IcosahedronGeometry(size * (0.92 + random() * 0.16), 1),
        ({ y }) => 0.92 + (y / size) * 0.2,
      );
      prop.shape(ball, color, {
        x: Math.cos(angle) * out,
        y: height * 0.72 + share * radius * 0.5 + size * 0.5,
        z: Math.sin(angle) * out,
      });
    }
  });
}
