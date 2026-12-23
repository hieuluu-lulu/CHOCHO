import { addBambooFence } from '../kit/hedges';
import type { WallFootprint } from '../kit/walls';
import type { WorldBuilder } from '../WorldBuilder';
import { FENCE, FENCE_HEIGHT } from './layout';

/** Higher than anybody ever gets. */
const CEILING = 14;

/**
 * An invisible barrier that nobody passes. The camera does: beyond it lie the paddies and the
 * river, which are there to be looked at. `from` is its underside.
 */
export function seal(world: WorldBuilder, { x, z, sizeX, sizeZ }: WallFootprint, from = 0): void {
  world.place({ x, z }, (prop) => prop.barrierBox(sizeX, CEILING - from, sizeZ, { y: from }));
}

/** A bamboo fence that can be seen over but not crossed. */
export function viewFence(world: WorldBuilder, footprint: WallFootprint): void {
  addBambooFence(world, { ...footprint, height: FENCE_HEIGHT });
  seal(world, footprint, FENCE_HEIGHT);
}

/**
 * Seals a line that runs along Z at `x`, from `from` to `to`, except for the gaps given as
 * `[from, to]` pairs: where a landing reaches out over the water.
 */
export function sealBank(
  world: WorldBuilder,
  x: number,
  from: number,
  to: number,
  gaps: readonly (readonly [from: number, to: number])[],
): void {
  let start = from;
  for (const [gapFrom, gapTo] of [...gaps].sort((a, b) => a[0] - b[0])) {
    seal(world, { x, z: (start + gapFrom) / 2, sizeX: FENCE + 0.1, sizeZ: gapFrom - start });
    start = gapTo;
  }
  seal(world, { x, z: (start + to) / 2, sizeX: FENCE + 0.1, sizeZ: to - start });
}
