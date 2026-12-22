import { Color, Float32BufferAttribute, type BufferGeometry } from 'three';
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
  const baked = parts.map((part) => {
    // Three.js shapes are partly indexed and partly not; merging needs them to agree.
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
    geometry.translate(part.x ?? 0, part.y ?? 0, part.z ?? 0);
    color.set(part.color);
    const count = geometry.getAttribute('position').count;
    const colors = Array.from({ length: count }, () => [color.r, color.g, color.b]).flat();
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    return geometry;
  });
  return mergeGeometries(baked);
}
