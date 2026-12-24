import { SphereGeometry, type BufferGeometry } from 'three';
import type { FaceLook } from '../../../data/faceLooks';

/** Half-axes of the usual head, and the height of its center above the hips. */
export const HEAD = { x: 0.33, y: 0.3, z: 0.31, lift: 0.7 } as const;
export const HAT_RADIUS = 0.43;
export const HAT_HEIGHT = 0.26;
/** Worn pushed back, so the fringe and the face show. */
export const HAT_TILT = 0.14;
export const HAT_LIFT = 0.115;

/** The shape of one person's head: an egg with cheeks and a jaw of its own. */
export class Skull {
  readonly x: number;
  readonly y: number;
  readonly z = HEAD.z;
  readonly #cheeks: number;
  readonly #jaw: number;

  constructor({ head, cheeks, jaw }: FaceLook) {
    this.x = HEAD.x * head.width;
    this.y = HEAD.y * head.height;
    this.#cheeks = cheeks;
    this.#jaw = jaw;
  }

  /** Extra width at height `y` from the center, as a factor: cheeks half way down, then the jaw. */
  widthAt(y: number): number {
    const down = Math.min(Math.max(-y / this.y, 0), 1);
    return (
      1 +
      this.#cheeks * Math.sin(Math.PI * down) +
      this.#jaw * Math.sin(Math.PI * Math.min(down * down * 1.1, 1))
    );
  }

  /** Depth of the skin at a point of the face, relative to the center. */
  faceZ(x: number, y: number): number {
    const across = x / (this.x * this.widthAt(y));
    return -this.z * Math.sqrt(Math.max(1 - across ** 2 - (y / this.y) ** 2, 0));
  }

  /** The head itself, or with `grown` a shell so many meters outside it. */
  surface(grown = 0, part: 'all' | 'lower-face' = 'all'): BufferGeometry {
    // Of the lower face only the front, from ear to ear below the nose.
    const reach = 1.12;
    const geometry =
      part === 'all'
        ? new SphereGeometry(1, 28, 20)
        : new SphereGeometry(1, 18, 8, Math.PI * 1.5 - reach, reach * 2, Math.PI * 0.6, 0.92);
    geometry.scale(this.x + grown, this.y + grown, this.z + grown);
    const positions = geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i += 1) {
      positions.setX(i, positions.getX(i) * this.widthAt(positions.getY(i)));
    }
    return geometry;
  }
}

/**
 * Pulls whatever would poke through the hat's cone back inside it, `margin` meters from the straw.
 * Coordinates are relative to the head's center.
 */
export function tuckUnderHat(geometry: BufferGeometry, margin: number): void {
  const positions = geometry.getAttribute('position');
  const cos = Math.cos(HAT_TILT);
  const sin = Math.sin(HAT_TILT);
  for (let i = 0; i < positions.count; i += 1) {
    // Into the hat's own frame: undo its lift, then its tilt.
    const x = positions.getX(i);
    const lifted = positions.getY(i) - HAT_LIFT;
    const height = lifted * cos + positions.getZ(i) * sin;
    const z = -lifted * sin + positions.getZ(i) * cos;
    if (height <= 0) continue;
    const room = Math.max(HAT_RADIUS * (1 - height / HAT_HEIGHT) - margin, 0);
    const reach = Math.hypot(x, z);
    if (reach <= room) continue;
    const pull = room / reach;
    positions.setXYZ(
      i,
      x * pull,
      height * cos - z * pull * sin + HAT_LIFT,
      height * sin + z * pull * cos,
    );
  }
}
