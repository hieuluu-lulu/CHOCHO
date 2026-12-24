import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Point } from './shapes';

/**
 * Flat-shaded shape from convex faces, each given by its corners in counter-clockwise order as
 * seen from outside. For a textured surface the caller lays out the texture coordinates.
 */
export function faces(polygons: readonly (readonly Point[])[]): BufferGeometry {
  const positions: number[] = [];
  for (const [first, ...rest] of polygons) {
    if (!first) continue;
    for (let i = 0; i + 1 < rest.length; i += 1) {
      const [second, third] = [rest[i], rest[i + 1]];
      if (second && third) positions.push(...first, ...second, ...third);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const uvs = new Float32Array((positions.length / 3) * 2);
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** A roof whose ridge runs along X above the middle, with level eaves all around. */
export interface RoofPlan {
  /** The eaves at both ends, and their distance from the ridge at the front and the back. */
  readonly minX: number;
  readonly maxX: number;
  readonly halfZ: number;
  /** Height of the ridge above the eaves. */
  readonly rise: number;
  /** Both ends of the ridge. An end short of the eaves is hipped; one that reaches them is a gable. */
  readonly ridge: readonly [from: number, to: number];
}

/** The roof as a closed shape resting on y = 0. */
export function createPitchedRoof({ minX, maxX, halfZ, rise, ridge }: RoofPlan): BufferGeometry {
  const frontLeft: Point = [minX, 0, -halfZ];
  const frontRight: Point = [maxX, 0, -halfZ];
  const backRight: Point = [maxX, 0, halfZ];
  const backLeft: Point = [minX, 0, halfZ];
  const left: Point = [ridge[0], rise, 0];
  const right: Point = [ridge[1], rise, 0];
  return faces([
    [frontLeft, left, right, frontRight],
    [backRight, right, left, backLeft],
    [frontRight, right, backRight],
    [backLeft, left, frontLeft],
    [frontLeft, frontRight, backRight, backLeft],
  ]);
}
