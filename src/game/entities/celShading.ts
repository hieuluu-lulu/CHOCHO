import { DataTexture, RedFormat, type BufferGeometry } from 'three';

/** Scenery draws first, then the contours, then the bodies on top of them. */
export const CONTOUR_ORDER = 1;
export const BODY_ORDER = 2;

/**
 * Three flat tones instead of a smooth falloff. Even the side turned away from the sun keeps more
 * than half of its light, so skin and fur never go muddy.
 */
export function createToneRamp(): DataTexture {
  const ramp = new DataTexture(new Uint8Array([150, 150, 208, 255]), 4, 1, RedFormat);
  ramp.needsUpdate = true;
  return ramp;
}

/**
 * The same shape grown by `width` meters along its normals; drawn inside-out it shows as a contour.
 * Skinning attributes are kept, so the contour of a skinned shape moves with it.
 */
export function createContour(geometry: BufferGeometry, width: number): BufferGeometry {
  const contour = geometry.clone();
  contour.deleteAttribute('color');
  const positions = contour.getAttribute('position');
  const normals = contour.getAttribute('normal');
  for (let i = 0; i < positions.count; i += 1) {
    positions.setXYZ(
      i,
      positions.getX(i) + normals.getX(i) * width,
      positions.getY(i) + normals.getY(i) * width,
      positions.getZ(i) + normals.getZ(i) * width,
    );
  }
  return contour;
}
