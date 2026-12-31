import { Vector3 } from 'three';
import { PALETTE } from '../../../../data/palette';
import { createRandom } from '../../../../utils/createRandom';
import { CELLS } from '../../foliage/atlas';
import { Leaves } from '../../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../../WorldBuilder';
import { addCulm } from '../bambooWork';
import { shaded } from '../loft';
import { tube, turned } from '../shapes';

const HEIGHT = 1.72;
/** Nobody climbs it; the camera sees over it. */
const BLOCKS = { height: 2.4, depth: 0.12 } as const;

/** Trái mướp: a luffa on its stalk, ribbed from end to end. */
function hangLuffa(prop: PropBuilder, at: Vector3, size: number): void {
  const body = turned(
    [
      [0, -0.36],
      [0.036, -0.34],
      [0.047, -0.22],
      [0.036, -0.06],
      [0.014, 0],
    ],
    9,
  ).scale(size, size, size);
  prop.shape(
    shaded(body, ({ x, y, z }) => 0.86 + Math.cos(Math.atan2(z, x) * 9) * 0.2 - y * 0.3),
    '#6E9A45',
    { x: at.x, y: at.y, z: at.z },
  );
  prop.shape(
    tube([at.x, at.y - 0.01, at.z], [at.x, at.y + 0.1, at.z + 0.03], 0.006, 3),
    PALETTE.leafGreen,
  );
}

/**
 * Giàn mướp: luffas that climb a frame of bamboo along a fence, with yellow flowers, their fruit
 * hanging down towards -Z. It runs along X.
 */
export function addLuffaTrellis(
  world: WorldBuilder,
  { long, ...origin }: Offset & { readonly long: number },
): void {
  const random = createRandom(41);
  const half = long / 2;
  world.place(origin, (prop) => {
    prop.barrierBox(long, BLOCKS.height, BLOCKS.depth);
    const posts = Math.max(Math.round(long / 0.8), 2);
    for (let post = 0; post <= posts; post += 1) {
      const x = (post / posts) * long - half;
      const past = HEIGHT + 0.08 + random() * 0.14;
      addCulm(prop, [x, 0, 0], [x + (random() - 0.5) * 0.08, past, 0.02], 0.022);
    }
    for (const y of [0.62, 1.12, HEIGHT])
      addCulm(prop, [-half - 0.1, y, 0.03], [half + 0.1, y + 0.03, 0.03], 0.017);

    const [vines, flowers] = [new Leaves(), new Leaves()];
    const light = new Vector3(0, 0.72, -0.7).normalize();
    const count = Math.round(long * 17);
    for (let leaf = 0; leaf < count; leaf += 1) {
      // Bare stalks at the foot, and thicker the higher it has got.
      const up = Math.pow(random(), 0.62);
      const y = 0.24 + up * (HEIGHT - 0.12);
      const x = (((leaf * 0.618) % 1) - 0.5) * (long + 0.12);
      const size = 0.13 + random() * 0.09 + up * 0.04;
      const turn = (random() - 0.5) * 1.3;
      vines.card(
        random() < 0.7 ? CELLS.hearts : CELLS.hedge,
        new Vector3(x, y, -0.05 - random() * 0.09),
        new Vector3(Math.cos(turn) * size, Math.sin(turn) * size, (random() - 0.5) * 0.1),
        new Vector3(-Math.sin(turn) * size, Math.cos(turn) * size, -0.07),
        light,
        { shade: 0.96 + up * 0.2 + random() * 0.28, warm: random() * 0.08 },
      );
      if (leaf % 6 === 0)
        flowers.card(
          CELLS.blossom,
          new Vector3(x + 0.08, y + 0.06, -0.17),
          new Vector3(0.055, 0, 0.01),
          new Vector3(0, 0.06, -0.02),
          light,
          { shade: 1.25 },
        );
    }
    prop.sheet(vines.build(), '#6B9C49');
    prop.sheet(flowers.build(), '#F2C23A');
    const fruits = Math.round(long * 2);
    for (let fruit = 0; fruit < fruits; fruit += 1) {
      const x = ((fruit + 0.3 + random() * 0.4) / fruits - 0.5) * long;
      hangLuffa(prop, new Vector3(x, 0.94 + random() * 0.5, -0.13), 0.85 + random() * 0.35);
    }
  });
}
