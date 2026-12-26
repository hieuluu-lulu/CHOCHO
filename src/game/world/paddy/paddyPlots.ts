import { CROP_MIX, type CropId } from '../../../data/crops';
import type { Bounds } from '../../physics/CollisionWorld';

/** A stretch of farmland, cut into plots. */
export interface PaddyRegion extends Bounds {
  /** The direction the rows of rice run in. */
  readonly rows: 'x' | 'z';
}

/** One plot, with what grows on it. */
export interface PaddyPlot extends PaddyRegion {
  readonly crop: CropId;
}

/** Work that is going on in the plot that holds a spot: part of it is done, the rest is not. */
export interface PaddyWork {
  readonly x: number;
  readonly z: number;
  /** What the plot looks like where it has been worked on, and where it has not. */
  readonly done: CropId;
  readonly left: CropId;
  /** The share that is done, counted from the side with the smaller X. */
  readonly share: number;
}

/** Plots lie just above the grass, which shows between them as the bunds. */
export const PLOT_HEIGHT = 0.03;
const BUND = 0.7;
const PLOT = { min: 8.5, max: 14 } as const;

/** Cuts farmland into plots with bunds between them, and says what grows on each. */
export function cutPlots(region: PaddyRegion, random: () => number): PaddyPlot[] {
  const plots: PaddyPlot[] = [];
  for (const [minX, maxX] of cut(region.minX, region.maxX, random)) {
    for (const [minZ, maxZ] of cut(region.minZ, region.maxZ, random)) {
      const crop = CROP_MIX[Math.floor(random() * CROP_MIX.length)] ?? 'green';
      plots.push({ minX, maxX, minZ, maxZ, rows: region.rows, crop });
    }
  }
  return plots;
}

/** Cuts a stretch into plots of varying width with a bund between them. */
function cut(from: number, to: number, random: () => number): (readonly [number, number])[] {
  const plots: (readonly [number, number])[] = [];
  let start = from;
  while (to - start > PLOT.min) {
    const rest = to - start;
    const size = rest < PLOT.max + PLOT.min ? rest : PLOT.min + random() * (PLOT.max - PLOT.min);
    plots.push([start + BUND / 2, start + size - BUND / 2]);
    start += size;
  }
  return plots;
}

export function overlaps(a: Bounds, b: Bounds): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

export function contains({ minX, maxX, minZ, maxZ }: Bounds, x: number, z: number): boolean {
  return x > minX && x < maxX && z > minZ && z < maxZ;
}

/** What is left of a plot narrower than this is not worth planting. */
const SLIVER = 2.4;

/** What is left of a plot where something else has been built on part of it. */
export function leaveOut(plot: PaddyPlot, built: Bounds): PaddyPlot[] {
  if (!overlaps(plot, built)) return [plot];
  const [west, east] = [Math.max(plot.minX, built.minX), Math.min(plot.maxX, built.maxX)];
  return [
    { ...plot, maxX: west },
    { ...plot, minX: east },
    { ...plot, minX: west, maxX: east, maxZ: built.minZ },
    { ...plot, minX: west, maxX: east, minZ: built.maxZ },
  ].filter(({ minX, maxX, minZ, maxZ }) => maxX - minX > SLIVER && maxZ - minZ > SLIVER);
}

/** Divides the plots in which work is going on into what is done and what is left. */
export function putToWork(plots: readonly PaddyPlot[], works: readonly PaddyWork[]): PaddyPlot[] {
  return plots.flatMap((plot) => {
    const work = works.find(({ x, z }) => contains(plot, x, z));
    if (!work) return [plot];
    const front = plot.minX + (plot.maxX - plot.minX) * work.share;
    return [
      { ...plot, maxX: front, crop: work.done },
      { ...plot, minX: front, crop: work.left },
    ];
  });
}
