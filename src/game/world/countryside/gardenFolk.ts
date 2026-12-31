import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import { FACING } from '../neighborhood/layout';
import { furrowBeside, GARDEN_BEDS, type GardenSide } from './gardenLayout';

/** From end to end of the furrow beside a bed, and back again, with the can in hand. */
function waterer(side: GardenSide, row: number, seed: number): FolkPlacement {
  const bed = GARDEN_BEDS.find((each) => each.side === side && each.row === row);
  if (!bed) throw new Error(`No bed ${String(row)} in the ${side} of the garden`);
  const z = furrowBeside(side, row);
  const [from, to] = [bed.minX + 0.5, bed.maxX - 0.5];
  return {
    task: 'water',
    x: from,
    z,
    yaw: FACING.east,
    seed,
    hat: 'leaf',
    back: true,
    route: [
      [from, z],
      [to, z],
    ],
  };
}

/** In the furrow on the near side of a bed and bent over it; `share` of the way along. */
function atBed(
  side: GardenSide,
  row: number,
  share: number,
  person: Pick<FolkPlacement, 'task' | 'seed'> & Partial<FolkPlacement>,
): FolkPlacement {
  const bed = GARDEN_BEDS.find((each) => each.side === side && each.row === row);
  if (!bed) throw new Error(`No bed ${String(row)} in the ${side} of the garden`);
  const x = bed.minX + (bed.maxX - bed.minX) * share;
  return { x, z: furrowBeside(side, row), yaw: FACING.north, ...person };
}

/** Who sees to the vegetables: waters, sets out seedlings, cuts cabbages and picks tomatoes. */
export const GARDEN_FOLK: readonly FolkGroup[] = [
  {
    id: 'garden-front',
    people: [
      waterer('west', 1, 1701),
      atBed('east', 12, 0.56, { task: 'reap', seed: 1702 }),
      atBed('east', 9, 0.4, { task: 'pick', seed: 1703 }),
      atBed('west', 6, 0.62, { task: 'reap', seed: 1704, old: true }),
    ],
  },
  {
    id: 'garden-back',
    people: [
      waterer('east', 13, 1711),
      atBed('west', 16, 0.5, { task: 'plant', seed: 1712 }),
      atBed('east', 23, 0.35, { task: 'reap', seed: 1713 }),
      atBed('east', 23, 0.7, { task: 'bundle', seed: 1714, hold: 'basket' }),
    ],
  },
];
