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
 * Bakes several positioned shapes into one geometry with vertex colours, so that a rigid object
 * costs one draw call. A shape that has tones of its own keeps them, in the colour of its part.
 * Where one shape has no texture coordinates none keeps them. The source geometries are consumed.
 */
export function mergeColoredParts(parts: readonly ColoredPart[]): BufferGeometry {
  const color = new Color();
  const baked = parts.map((part) => {
    // Three.js shapes are partly indexed and partly not; merging needs them to agree.
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
    geometry.translate(part.x ?? 0, part.y ?? 0, part.z ?? 0);
    color.set(part.color);
    const count = geometry.getAttribute('position').count;
    const tones = geometry.hasAttribute('color') ? geometry.getAttribute('color') : null;
    const colors = new Float32Array(count * 3);
    for (let corner = 0; corner < count; corner += 1) {
      colors[corner * 3] = color.r * (tones?.getX(corner) ?? 1);
      colors[corner * 3 + 1] = color.g * (tones?.getY(corner) ?? 1);
      colors[corner * 3 + 2] = color.b * (tones?.getZ(corner) ?? 1);
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    return geometry;
  });
  if (baked.some((geometry) => !geometry.hasAttribute('uv')))
    for (const geometry of baked) geometry.deleteAttribute('uv');
  return mergeGeometries(baked);
}
