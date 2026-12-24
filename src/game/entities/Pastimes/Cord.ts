import {
  BufferGeometry,
  Float32BufferAttribute,
  Line,
  LineBasicMaterial,
  type Vector3,
} from 'three';

/** A thin cord between two points that sags in the middle: a fishing line, or that of a kite. */
export class Cord {
  readonly object: Line;
  readonly #points: Float32BufferAttribute;

  constructor(color: string, points = 12) {
    this.#points = new Float32BufferAttribute(points * 3, 3);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', this.#points);
    this.object = new Line(geometry, new LineBasicMaterial({ color }));
    // It is drawn wherever its ends are, and only while somebody holds one of them.
    this.object.frustumCulled = false;
  }

  /** Runs from one point to the other, `sag` lower in the middle than a straight line. */
  span(from: Vector3, to: Vector3, sag: number): void {
    const last = this.#points.count - 1;
    for (let index = 0; index <= last; index += 1) {
      const share = index / last;
      this.#points.setXYZ(
        index,
        from.x + (to.x - from.x) * share,
        from.y + (to.y - from.y) * share - Math.sin(share * Math.PI) * sag,
        from.z + (to.z - from.z) * share,
      );
    }
    this.#points.needsUpdate = true;
  }
}
