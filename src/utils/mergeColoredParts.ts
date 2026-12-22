import { BufferAttribute, Color, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface ColoredPart {
  readonly geometry: BufferGeometry;
  readonly color: string;
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
}

/**
 * Bakes several positioned, single-colour shapes into one geometry with vertex colours, so that a
 * rigid object costs one draw call. The source geometries are consumed.
 */
export function mergeColoredParts(parts: readonly ColoredPart[]): BufferGeometry {
  const color = new Color();
  const baked = parts.map(({ geometry, ...part }) => {
    geometry.translate(part.x ?? 0, part.y ?? 0, part.z ?? 0);
    const count = geometry.getAttribute('position').count;
    // Three.js shapes are partly indexed and partly not; merging needs them to agree. Keeping the
    // indices lets a box stay at 24 vertices instead of 36.
    if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, i) => i));

    // One byte per channel is plenty for flat colours and a quarter of the memory of floats.
    color.set(part.color);
    const rgb = [color.r, color.g, color.b].map((channel) => Math.round(channel * 255));
    const colors = new Uint8Array(count * 3);
    for (let i = 0; i < colors.length; i += 1) colors[i] = rgb[i % 3] ?? 0;
    geometry.setAttribute('color', new BufferAttribute(colors, 3, true));
    return geometry;
  });
  return mergeGeometries(baked);
}
