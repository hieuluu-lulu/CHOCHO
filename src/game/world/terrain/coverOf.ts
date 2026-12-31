import type { Bounds } from '../../physics/CollisionWorld';

/** Side of the squares by which the rectangles are looked up, in meters. */
const CELL = 8;
const OFFSET = 4096;
const keyOf = (column: number, row: number): number =>
  (column + OFFSET) * OFFSET * 2 + row + OFFSET;
const NONE: readonly Bounds[] = [];

/**
 * Tells whether a spot lies in one of many rectangles, their edges included. It looks at no more
 * of them than are near: every tuft of grass asks, and there are hundreds of yards and lanes.
 */
export function coverOf(rectangles: readonly Bounds[]): (x: number, z: number) => boolean {
  const cells = new Map<number, Bounds[]>();
  for (const bounds of rectangles) {
    const { minX, maxX, minZ, maxZ } = bounds;
    for (let column = Math.floor(minX / CELL); column <= Math.floor(maxX / CELL); column += 1)
      for (let row = Math.floor(minZ / CELL); row <= Math.floor(maxZ / CELL); row += 1) {
        const key = keyOf(column, row);
        const cell = cells.get(key);
        if (cell) cell.push(bounds);
        else cells.set(key, [bounds]);
      }
  }
  return (x, z) => {
    for (const bounds of cells.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NONE)
      if (x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ) return true;
    return false;
  };
}
