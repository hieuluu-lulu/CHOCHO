import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import type { Point } from './shapes';

const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const normal = new Vector3();

/**
 * Collects flat-shaded triangles for shapes that no ready-made geometry fits: leaves, fronds,
 * clipped hedges. Every face is wound to look away from a point `inside` the shape, so callers
 * list corners in any order. For a flat sheet seen from one side, `inside` is a point behind it.
 */
export class Facets {
  readonly #positions: number[] = [];

  /** Whether nothing has been collected yet. */
  get isEmpty(): boolean {
    return this.#positions.length === 0;
  }

  triangle(p: Point, q: Point, r: Point, inside: Point): this {
    a.fromArray(p);
    b.fromArray(q);
    c.fromArray(r);
    normal.subVectors(b, a).cross(c.sub(a));
    // The face should look away from `inside`; `a` lies on it.
    const faces = normal.dot(a.sub(b.fromArray(inside))) >= 0;
    const second = faces ? q : r;
    const third = faces ? r : q;
    this.#positions.push(p[0], p[1], p[2], second[0], second[1], second[2]);
    this.#positions.push(third[0], third[1], third[2]);
    return this;
  }

  /** Four corners in order around the face. */
  quad(p: Point, q: Point, r: Point, s: Point, inside: Point): this {
    return this.triangle(p, q, r, inside).triangle(p, r, s, inside);
  }

  /** Triangles from `apex` to every edge of `rim`; a closed rim also joins its ends. */
  fan(apex: Point, rim: readonly Point[], inside: Point, closed = true): this {
    const edges = closed ? rim.length : rim.length - 1;
    for (let i = 0; i < edges; i += 1) {
      const [from, to] = [rim[i], rim[(i + 1) % rim.length]];
      if (from && to) this.triangle(apex, from, to, inside);
    }
    return this;
  }

  /** Bands between two rims with the same number of corners; closed rims also join their ends. */
  band(lower: readonly Point[], upper: readonly Point[], inside: Point, closed = true): this {
    const edges = closed ? lower.length : lower.length - 1;
    for (let i = 0; i < edges; i += 1) {
      const next = (i + 1) % lower.length;
      const [p, q, r, s] = [lower[i], lower[next], upper[next], upper[i]];
      if (p && q && r && s) this.quad(p, q, r, s, inside);
    }
    return this;
  }

  /** The collected faces, each with its own flat normal. */
  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const corners = this.#positions.length / 3;
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    // Everything in the world is merged into shared meshes, which all carry texture coordinates.
    geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array(corners * 2), 2));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** The middle of some points: a spot inside any convex shape they are the corners of. */
export function centroid(points: readonly Point[]): Point {
  let [x, y, z] = [0, 0, 0];
  for (const [pointX, pointY, pointZ] of points) {
    x += pointX;
    y += pointY;
    z += pointZ;
  }
  return [x / points.length, y / points.length, z / points.length];
}

/** `count` corners of a flat ring around the Y axis at height `y`, starting at angle `turn`. */
export function ringOf(count: number, radius: number, y: number, turn = 0): Point[] {
  return Array.from({ length: count }, (_, index): Point => {
    const angle = turn + (index / count) * Math.PI * 2;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  });
}
