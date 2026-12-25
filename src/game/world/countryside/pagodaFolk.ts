import type { FolkGroup } from '../../../data/folk';
import { sellerAt, stroller } from '../neighborhood/crowds';
import { FACING } from '../neighborhood/layout';
import {
  BODHI,
  BURNER,
  CHANTER,
  CUSHIONS,
  GUANYIN_POND,
  PAGODA_LEAVES,
  PAGODA_MIDDLE,
  PAGODA_VENDORS,
} from './pagodaLayout';

const [NORTH_BACK, NORTH_FRONT, , MIDDLE_FRONT, , , SOUTH_BACK, SOUTH_FRONT] = CUSHIONS;
const at = (spot: { readonly x: number; readonly z: number } | undefined) => ({
  x: spot?.x ?? 0,
  z: spot?.z ?? 0,
});
/** Once round the heap of leaves, so far from its middle: from the trees, and back to them. */
const roundHeap = (reach: number): (readonly [number, number])[] =>
  Array.from({ length: 8 }, (_, corner) => {
    const { x, z } = PAGODA_LEAVES.heap;
    const angle = (corner / 8) * Math.PI * 2;
    return [x + Math.cos(angle) * reach, z - Math.sin(angle) * reach] as const;
  });
const devout = { task: 'kneel', yaw: FACING.west, robe: 'lay' } as const;

/**
 * Whoever is at the pagoda today: the monk who chants and those who kneel behind him, people with
 * incense at the burner, the novice with the broom, the abbot, and the two who sell flowers and
 * fruit outside. The cushion in the middle and the front of the burner are left to the player.
 */
export const PAGODA_FOLK: readonly FolkGroup[] = [
  {
    id: 'pagoda-hall',
    people: [
      { task: 'chant', ...CHANTER, yaw: FACING.west, seed: 1401, robe: 'monk' },
      { ...devout, ...at(NORTH_BACK), seed: 1402, old: true },
      { ...devout, ...at(NORTH_FRONT), seed: 1403 },
      { ...devout, ...at(MIDDLE_FRONT), seed: 1404 },
      { ...devout, ...at(SOUTH_BACK), seed: 1405, old: true },
      { ...devout, ...at(SOUTH_FRONT), seed: 1406, child: true },
    ],
  },
  {
    id: 'pagoda-court',
    people: [
      { task: 'pray', x: BURNER.x, z: BURNER.z - 1.4, yaw: FACING.south, seed: 1410, hat: 'none' },
      {
        task: 'pray',
        x: BURNER.x + 0.35,
        z: BURNER.z + 1.36,
        yaw: 0.25,
        seed: 1411,
        robe: 'lay',
        old: true,
      },
      // Chú tiểu sweeps up under the old cây đa, and the leaves fall faster than that.
      {
        task: 'sweep',
        x: 143,
        z: PAGODA_MIDDLE + 5.4,
        yaw: 0,
        seed: 1412,
        child: true,
        robe: 'monk',
        route: [
          [143, PAGODA_MIDDLE + 5.4],
          ...roundHeap(2.4),
          ...roundHeap(1.4),
          [142.4, PAGODA_MIDDLE + 7.8],
          [143, PAGODA_MIDDLE + 9.4],
        ],
      },
      {
        task: 'chat',
        x: 137.2,
        z: PAGODA_MIDDLE - 5.6,
        yaw: FACING.east,
        seed: 1413,
        robe: 'monk',
        old: true,
      },
      { task: 'chat', x: 138.4, z: PAGODA_MIDDLE - 5.4, yaw: FACING.west, seed: 1414 },
      { task: 'chat', x: 138, z: PAGODA_MIDDLE - 6.6, yaw: 2.5, seed: 1415, child: true },
      stroller(
        1416,
        [
          [156.4, PAGODA_MIDDLE + 0.7],
          [141.6, PAGODA_MIDDLE + 0.9],
          [140.6, PAGODA_MIDDLE + 3.6],
          [140.6, GUANYIN_POND.z - 4.6],
        ],
        { back: true, hold: 'basket' },
      ),
      stroller(
        1417,
        [
          [143.4, PAGODA_MIDDLE - 0.9],
          [153, PAGODA_MIDDLE - 0.7],
        ],
        { back: true, robe: 'lay' },
      ),
      stroller(
        1418,
        [
          [BODHI.x - 3, BODHI.z + 3.2],
          [BODHI.x + 3, BODHI.z + 3],
          [BODHI.x + 3.2, BODHI.z - 3],
          [BODHI.x - 3.2, BODHI.z - 3],
        ],
        { robe: 'monk' },
      ),
      // Before the Lady in white.
      {
        task: 'pray',
        x: GUANYIN_POND.x,
        z: GUANYIN_POND.z - 3.9,
        yaw: FACING.south,
        seed: 1419,
        robe: 'lay',
      },
      {
        task: 'pray',
        x: GUANYIN_POND.x + 1.1,
        z: GUANYIN_POND.z - 3.8,
        yaw: FACING.south,
        seed: 1420,
        child: true,
        hat: 'none',
      },
      ...PAGODA_VENDORS.map((vendor, index) => sellerAt(vendor, 1421 + index)),
      {
        task: 'chat',
        x: 155.1,
        z: PAGODA_MIDDLE - 5.2,
        yaw: FACING.west,
        seed: 1423,
        hold: 'basket',
      },
    ],
  },
];
