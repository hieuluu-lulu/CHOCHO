import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import { COUNTRY_PADDIES, FIELD_WORKS } from '../countryside/fields';
import type { PaddyField } from '../createPaddies';
import { contains, type PaddyWork } from '../paddy/paddyPlots';
import { FACING } from './layout';

/** Farmers stand this far apart along the line up to which the work is done. */
const APART = 1.55;

export interface WorkLine {
  readonly work: PaddyWork;
  /** Up to here it is done, seen along X; and how far the plot reaches along Z. */
  readonly front: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** Where the line of work lies in the plot that somebody works in. */
export function workLine(fields: readonly PaddyField[], work: PaddyWork): WorkLine {
  const plots = fields.flatMap((field) => field.plots);
  const here = plots.find((plot) => contains(plot, work.x, work.z));
  if (!here) throw new Error(`Nobody can work at ${String(work.x)}, ${String(work.z)}: no paddy`);
  const same = plots.filter(({ minZ, maxZ, minX, maxX }) => {
    const beside = Math.abs(minX - here.maxX) < 1e-6 || Math.abs(maxX - here.minX) < 1e-6;
    return minZ === here.minZ && maxZ === here.maxZ && beside;
  });
  const other = same[0] ?? here;
  const [first, second] = here.minX < other.minX ? [here, other] : [other, here];
  const { minZ, maxZ } = here;
  return { work, front: first.maxX, minX: first.minX, maxX: second.maxX, minZ, maxZ };
}

/** Everybody who works in one plot: a row along the front, and whoever sees to the rest. */
function crewAt(line: WorkLine, id: string, seed: number, eastBund: boolean): FolkGroup {
  const { work, front, minX, maxX, minZ, maxZ } = line;
  const count = Math.min(5, Math.floor((maxZ - minZ - 1) / APART));
  const bund = eastBund ? maxX + 0.35 : minX - 0.35;
  const middle = (minZ + maxZ) / 2;
  const planting = work.done === 'seedling';
  const row = Array.from({ length: count }, (_, index): FolkPlacement => {
    // None of them is quite as far as the next.
    const ahead = Math.sin(index * 2.3 + seed) * 0.22;
    return {
      task: planting ? 'plant' : 'reap',
      // Who plants goes backwards and looks at what is planted; who reaps looks at what is ripe.
      x: planting ? front + 0.62 + ahead : front - 0.42 + ahead,
      z: middle + (index - (count - 1) / 2) * APART,
      yaw: planting ? FACING.west : FACING.east,
      seed: seed + index,
    };
  });
  const back = Math.max(minX + 1, front - 3.2);
  const others: readonly FolkPlacement[] = planting
    ? [
        // Brings more seedlings along the bund.
        carrier(seed + 20, bund, minZ + 0.6, maxZ - 0.6),
      ]
    : [
        { task: 'bundle', x: back, z: middle - 1.6, yaw: FACING.south, seed: seed + 21 },
        { task: 'bundle', x: back - 0.5, z: middle + 2.1, yaw: FACING.east, seed: seed + 22 },
        carrier(seed + 20, bund, minZ + 0.6, maxZ - 0.6),
      ];
  return { id, people: [...row, ...others] };
}

/** Up and down the bund with a pole across the shoulder. */
function carrier(seed: number, x: number, from: number, to: number): FolkPlacement {
  return {
    task: 'carry',
    x,
    z: from,
    yaw: 0,
    seed,
    hat: 'leaf',
    back: true,
    route: [
      [x, from],
      [x, to],
    ],
  };
}

export const FIELD_LINES: readonly WorkLine[] = FIELD_WORKS.map((work) =>
  workLine(COUNTRY_PADDIES, work),
);

/** Along these bunds the pole-bearers go on the side towards the larger X: a hut is on the other. */
const EAST_BUND: readonly number[] = [2];

/** The farmers. */
export const FIELD_FOLK: readonly FolkGroup[] = FIELD_LINES.map((line, index) =>
  crewAt(line, `field-${String(index + 1)}`, 200 + index * 30, EAST_BUND.includes(index)),
);

/** Where sheaves lie on the stubble behind the reapers. */
export function sheavesAt({
  work,
  front,
  minX,
  minZ,
  maxZ,
}: WorkLine): readonly (readonly [number, number, number])[] {
  if (work.done !== 'stubble') return [];
  const spots: (readonly [number, number, number])[] = [];
  for (let x = front - 1.5; x > minX + 0.8; x -= 1.7)
    for (let z = minZ + 1; z < maxZ - 0.8; z += 2.1)
      spots.push([x + Math.sin(z * 3) * 0.3, z + Math.cos(x * 2) * 0.35, x * 1.3 + z]);
  return spots;
}
