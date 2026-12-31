import type { BufferGeometry } from 'three';

/**
 * Every corner that a shape draws, three for each triangle, by its number in the attributes. The
 * meshes of a district share those, and each draws a part of them.
 */
export function cornersOf(geometry: BufferGeometry): number[] {
  const { index, drawRange } = geometry;
  const all = index?.count ?? geometry.getAttribute('position').count;
  const count = Math.min(drawRange.count, all - drawRange.start);
  return Array.from({ length: count }, (_, at) => {
    const corner = drawRange.start + at;
    return index ? index.getX(corner) : corner;
  });
}
