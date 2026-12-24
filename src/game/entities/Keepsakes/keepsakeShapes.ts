import {
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  SphereGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';

/** Shapes that the keepsakes are put together from. */

/** Ellipsoid; everything rounded starts as one. */
export function blob(x: number, y: number, z: number, detail = 16): SphereGeometry {
  return new SphereGeometry(1, detail, Math.ceil(detail * 0.7)).scale(x, y, z);
}

/** Surface of revolution around Y, or a slice of one, from `[radius, height]` pairs, bottom to top. */
export function turned(
  profile: readonly (readonly [number, number])[],
  segments = 24,
  from = 0,
  angle = Math.PI * 2,
): LatheGeometry {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments,
    from,
    angle,
  );
}

/** A flat cut-out with softened edges, centred on the XY plane. */
export function cutOut(shape: Shape, thickness: number, bevel = 0.012): BufferGeometry {
  return new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 10,
  }).translate(0, 0, -thickness / 2);
}

export function polygon(points: readonly (readonly [number, number])[]): Shape {
  return new Shape(points.map(([x, y]) => new Vector2(x, y)));
}

export function stick(length: number, radius = 0.014): CylinderGeometry {
  return new CylinderGeometry(radius, radius, length, 8);
}
