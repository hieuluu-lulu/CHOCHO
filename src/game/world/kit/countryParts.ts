import { BufferGeometry, Float32BufferAttribute } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder } from '../WorldBuilder';
import type { Point } from './shapes';

/** How far the upper layer of a thatched roof is set back from the eaves, and lifted above them. */
const THATCH_INSET = 0.28;
const THATCH_LIFT = 0.13;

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

/**
 * Thatch in two shaggy layers: weathered straw along the eaves and a fresher layer above it, set
 * back from every eave but flush with a gable end. Returns the height of the ridge above `at`.
 */
export function addThatch(prop: PropBuilder, plan: RoofPlan, at: Offset): number {
  const { minX, maxX, halfZ, rise, ridge } = plan;
  prop.shape(createPitchedRoof(plan), PALETTE.strawShade, at);

  const pitch = rise / halfZ;
  // A hip is set back by as much as keeps the upper layer parallel to the lower one.
  const setBack = (eave: number, end: number): number =>
    eave + ((end - eave) * THATCH_INSET) / halfZ;
  const upper: RoofPlan = {
    minX: setBack(minX, ridge[0]),
    maxX: setBack(maxX, ridge[1]),
    halfZ: halfZ - THATCH_INSET,
    rise: pitch * (halfZ - THATCH_INSET),
    ridge,
  };
  const lifted = { ...at, y: (at.y ?? 0) + pitch * THATCH_INSET + THATCH_LIFT };
  prop.shape(createPitchedRoof(upper), PALETTE.thatch, lifted);
  return rise + THATCH_LIFT;
}
