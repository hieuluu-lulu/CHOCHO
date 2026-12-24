import type { FolkPlacement } from '../../../data/folk';
import { STOOL_HEIGHT, STOOL_REACH } from '../kit/streetLife';

/** Ways to put people into streets and markets, for the lists of who is where. */

interface Spot {
  readonly x: number;
  readonly z: number;
}
type Corner = readonly [x: number, z: number];
type More = Partial<Omit<FolkPlacement, 'x' | 'z' | 'seed' | 'route'>>;

/** Behind the mat of a vendor who sells from the ground, sitting low, under a leaf hat. */
export function sellerAt(
  vendor: (Spot & { readonly yaw: number }) | undefined,
  seed: number,
): FolkPlacement {
  const { x, z, yaw } = vendor ?? { x: 0, z: 0, yaw: 0 };
  return {
    task: 'sit',
    x: x + Math.sin(yaw) * 0.78,
    z: z + Math.cos(yaw) * 0.78,
    yaw,
    seed,
    seat: 0.12,
    hold: seed % 2 === 0 ? 'fan' : 'none',
    hat: 'leaf',
  };
}

/** On a stool at a low table, `side` quarter turns round it, facing its middle. */
export function seatedAt(
  table: Spot | undefined,
  side: number,
  seed: number,
  more: More = {},
): FolkPlacement {
  const { x, z } = table ?? { x: 0, z: 0 };
  const angle = (side * Math.PI) / 2;
  return {
    task: 'sit',
    x: x + Math.sin(angle) * STOOL_REACH,
    z: z + Math.cos(angle) * STOOL_REACH,
    yaw: angle,
    seed,
    seat: STOOL_HEIGHT,
    ...more,
  };
}

/** Somebody on the way along a route: round and round, or with `back` there and back again. */
export function stroller(
  seed: number,
  route: readonly [Corner, ...Corner[]],
  more: More = {},
): FolkPlacement {
  return { task: 'stroll', x: route[0][0], z: route[0][1], yaw: 0, seed, route, ...more };
}
