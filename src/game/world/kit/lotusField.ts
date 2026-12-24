import { CircleGeometry, OctahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Bounds } from '../../physics/CollisionWorld';
import type { WorldBuilder } from '../WorldBuilder';
import { Facets, ringOf } from './facets';
import { faceted, tube, type Point } from './shapes';
import { seedAt } from './variation';

const LEAF_SIDES = 8;
const PETALS = 6;

/**
 * Đầm sen: lotus all over an oval lake, some leaves flat on the water and most of them held above
 * it on stalks, with flowers and buds between. Nobody is stopped by them. `isOpen` keeps a spot
 * free, e.g. where a walk leads across.
 */
export function addLotusField(
  world: WorldBuilder,
  lake: Bounds,
  count: number,
  isOpen: (x: number, z: number) => boolean,
): void {
  const random = createRandom(seedAt(lake.minX, lake.maxZ, count));
  const [x, z] = [(lake.minX + lake.maxX) / 2, (lake.minZ + lake.maxZ) / 2];
  const [halfX, halfZ] = [(lake.maxX - lake.minX) / 2 - 1.2, (lake.maxZ - lake.minZ) / 2 - 1.2];
  world.place({ x, z }, (prop) => {
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const reach = Math.sqrt(random());
      const [atX, atZ] = [Math.cos(angle) * reach * halfX, Math.sin(angle) * reach * halfZ];
      const [size, lift, kind] = [0.3 + random() * 0.32, random(), random()];
      if (!isOpen(x + atX, z + atZ)) continue;
      if (kind < 0.3) {
        const pad = new CircleGeometry(size, LEAF_SIDES).rotateX(-Math.PI / 2);
        prop.shape(pad, PALETTE.lotusLeaf, { x: atX, y: 0.06, z: atZ, yaw: angle });
        continue;
      }
      const height = 0.3 + lift * 0.55;
      const stalk = tube([atX, -0.2, atZ], [atX, height, atZ], 0.018, 3);
      prop.shape(stalk, PALETTE.leafLight);
      if (kind > 0.84) {
        addFlower(prop.shape.bind(prop), [atX, height + 0.1, atZ], 0.16 + size * 0.2, kind > 0.95);
        continue;
      }
      // A leaf like a shallow dish, seen from above and from below.
      const leaf = new Facets();
      const rim = ringOf(LEAF_SIDES, size, height + 0.07);
      leaf.fan([0, height, 0], rim, [0, height - 1, 0]);
      leaf.fan([0, height - 0.01, 0], rim, [0, height + 1, 0]);
      const color = lift > 0.5 ? PALETTE.lotusLeaf : PALETTE.leafLight;
      prop.shape(leaf.build(), color, { x: atX, z: atZ });
    }
  });
}

type AddShape = (
  geometry: ReturnType<typeof faceted>,
  color: string,
  at?: { x?: number; y?: number; z?: number },
) => unknown;

/** An open flower with its yellow heart, or a bud that is still shut. */
function addFlower(shape: AddShape, [x, y, z]: Point, size: number, bud: boolean): void {
  if (bud) {
    const closed = faceted(new OctahedronGeometry(size * 0.62, 0).scale(0.7, 1.5, 0.7));
    shape(closed, PALETTE.lotusPink, { x, y, z });
    return;
  }
  const flower = new Facets();
  const inside: Point = [0, -0.2, 0];
  for (let petal = 0; petal < PETALS; petal += 1) {
    const at = (offset: number, reach: number, height: number): Point => {
      const angle = ((petal + offset) / PETALS) * Math.PI * 2;
      return [Math.cos(angle) * reach, height, Math.sin(angle) * reach];
    };
    const [left, tip, right] = [
      at(-0.45, size * 0.7, size * 0.3),
      at(0, size * 1.5, size),
      at(0.45, size * 0.7, size * 0.3),
    ];
    flower.triangle([0, 0, 0], left, tip, inside).triangle([0, 0, 0], tip, right, inside);
    flower.triangle([0, 0, 0], left, tip, [0, 9, 0]).triangle([0, 0, 0], tip, right, [0, 9, 0]);
  }
  shape(flower.build(), PALETTE.lotusPink, { x, y, z });
  shape(faceted(new OctahedronGeometry(size * 0.34, 0)), PALETTE.gold, { x, y: y + size * 0.3, z });
}
