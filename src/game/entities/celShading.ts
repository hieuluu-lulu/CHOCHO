import { BufferGeometry, DataTexture, RedFormat } from 'three';

/**
 * Scenery draws first, then the sky in what is left of the picture, then the contours, then the
 * bodies on top of them. A contour leaves no depth behind, so a sky drawn later would wipe it out.
 */
export const SKY_ORDER = 1;
export const CONTOUR_ORDER = 2;
export const BODY_ORDER = 3;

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
 * What binds a skinned shape to its bones is shared with it, so its contour moves along; what a
 * line in one flat colour has no use for is left out.
 */
export function createContour(geometry: BufferGeometry, width: number): BufferGeometry {
  const contour = new BufferGeometry();
  contour.setIndex(geometry.index);
  for (const name of ['skinIndex', 'skinWeight']) {
    if (geometry.hasAttribute(name)) contour.setAttribute(name, geometry.getAttribute(name));
  }
  const positions = geometry.getAttribute('position').clone();
  contour.setAttribute('position', positions);
  const normals = geometry.getAttribute('normal');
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
