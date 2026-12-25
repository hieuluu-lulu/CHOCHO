import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import { EAST_RISES } from './eastLayout';
import { outBetween, spotOnRow, teaGrounds, type TeaGround } from './teaRows';

const GROUNDS = teaGrounds(EAST_RISES);

/** Below which row, counted from the top, and at which angle round the hill somebody stands. */
type Place = readonly [row: number, angle: number];

/** Pickers between two rows, all with their faces to the hill and a bush right in front of them. */
function pickers(id: string, on: string, seed: number, places: readonly Place[]): FolkGroup {
  const ground = groundOf(on);
  return {
    id,
    people: places.map(([row, angle], index): FolkPlacement => {
      const [x, z] = spotOnRow(ground, outBetween(row), angle);
      const { rise } = ground;
      return {
        task: 'pick',
        x,
        z,
        yaw: Math.atan2(x - rise.x, z - rise.z),
        seed: seed + index,
        hat: index % 4 === 3 ? 'scarf' : 'leaf',
        old: index % 5 === 2,
      };
    }),
  };
}

function groundOf(id: string): TeaGround {
  const ground = GROUNDS.find(({ rise }) => rise.id === id);
  if (!ground) throw new Error(`No tea grows on ${id}`);
  return ground;
}

/** Down a lane between the rows with two full baskets, and up again. */
function carrier(on: string, lane: number, seed: number): FolkPlacement {
  const ground = groundOf(on);
  const route = [13, 20, 27, 34].map((out) => spotOnRow(ground, out, ground.lanes[lane] ?? 0));
  const [x, z] = route[0] ?? [0, 0];
  return { task: 'carry', x, z, yaw: 0, seed, hat: 'leaf', back: true, route };
}

/** The people who pick the tea: where the way comes by, and on the slopes that it looks out on. */
export const TEA_FOLK: readonly FolkGroup[] = [
  pickers('tea-south', 'tea-hill', 1501, [
    [12, 1.85],
    [13, 1.98],
    [13, 1.87],
    [15, 1.95],
    [16, 1.99],
  ]),
  pickers('tea-north', 'tea-hill', 1511, [
    [17, -1.375],
    [17, -1.535],
    [18, -1.43],
  ]),
  { id: 'tea-lane', people: [carrier('tea-hill', 0, 1520)] },
  pickers('tea-lake', 'tea-knoll-1', 1521, [
    [6, 2.2],
    [7, 2.455],
    [7, 2.185],
  ]),
  pickers('tea-bridge', 'tea-knoll-3', 1531, [
    [6, -2.745],
    [5, -2.005],
  ]),
];
