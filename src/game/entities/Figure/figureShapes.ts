import { LatheGeometry, SphereGeometry, Vector2 } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';

/** Shapes that everything on a person is made of. */

/** Surface of revolution around Y from `[radius, height]` pairs, listed bottom to top. */
export function turned(
  profile: readonly (readonly [number, number])[],
  segments = 20,
): LatheGeometry {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments,
  );
}

/** Sphere for joints, hands and feet. */
export function ball(radius: number): SphereGeometry {
  return new SphereGeometry(radius, 14, 10);
}

/** Sphere for details that are only a few pixels large on screen. */
export function bead(radius: number): SphereGeometry {
  return new SphereGeometry(radius, 10, 8);
}

export type { ColoredPart };
