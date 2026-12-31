import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import type { Point } from '../kit/shapes';
import { onSheet, type Cell } from './atlas';

/** How bright a leaf is, and how far it goes towards yellow (positive) or blue (negative). */
export interface Tint {
  readonly shade: number;
  readonly warm?: number;
}

interface Corner {
  readonly at: Vector3;
  readonly light: Vector3;
  readonly u: number;
  readonly v: number;
  readonly tint: Tint;
}

/** A station of a ribbon: its middle, its half-width, how far its sides hang, and its tint. */
export interface Stretch {
  readonly at: Point;
  readonly wide: number;
  readonly sag: number;
  readonly tint: Tint;
}

const across = new Vector3();
const over = new Vector3();
const UP = new Vector3(0, 1, 0);

/**
 * Collects leaves: flat pictures from the sheet, seen from both sides. Each is lit as if it looked
 * the way it is told to rather than the way it lies, so that a crown of many has one round shade.
 */
export class Leaves {
  /** Whether leaves are seen from below as well; those close to the ground are not. */
  readonly #under: boolean;
  readonly #positions: number[] = [];
  readonly #normals: number[] = [];
  readonly #uvs: number[] = [];
  readonly #colors: number[] = [];
  readonly #faces: number[] = [];

  constructor({ under = true }: { readonly under?: boolean } = {}) {
    this.#under = under;
  }

  /**
   * A picture with its middle at a spot, reaching `right` and `up` from there. `foot` is the tint
   * along its lower edge if it differs.
   */
  card(
    cell: Cell,
    at: Vector3,
    right: Vector3,
    up: Vector3,
    light: Vector3,
    tint: Tint,
    foot = tint,
  ): this {
    const corner = (u: number, v: number): Corner => ({
      at: at
        .clone()
        .addScaledVector(right, u * 2 - 1)
        .addScaledVector(up, v * 2 - 1),
      light,
      u,
      v,
      tint: v === 0 ? foot : tint,
    });
    return this.#quad(cell, corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1));
  }

  /**
   * A long leaf that follows a line, its picture lying along it: two halves that meet in the rib
   * and hang to either side.
   */
  ribbon(cell: Cell, stretches: readonly Stretch[]): this {
    const spots = stretches.map(({ at }) => new Vector3(...at));
    const rows = stretches.map(({ wide, sag, tint }, index): [Corner, Corner, Corner] => {
      const at = spots[index] ?? new Vector3();
      const [before, after] = [spots[index - 1] ?? at, spots[index + 1] ?? at];
      over.subVectors(after, before).normalize();
      across.crossVectors(over, UP).normalize();
      const upright = new Vector3().crossVectors(across, over).normalize();
      const u = index / Math.max(stretches.length - 1, 1);
      const side = (way: number): Corner => ({
        at: at
          .clone()
          .addScaledVector(across, way * wide)
          .addScaledVector(UP, -sag * Math.abs(way)),
        light: upright
          .clone()
          .addScaledVector(across, way * 0.7)
          .normalize(),
        u,
        v: 0.5 + way * 0.5,
        tint: way === 0 ? tint : { ...tint, shade: tint.shade * 0.92 },
      });
      return [side(-1), side(0), side(1)];
    });
    rows.forEach((row, index) => {
      const next = rows[index + 1];
      if (!next) return;
      this.#quad(cell, row[0], next[0], next[1], row[1]);
      this.#quad(cell, row[1], next[1], next[2], row[2]);
    });
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setIndex(this.#faces);
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.#normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.#uvs, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#colors, 3));
    return geometry;
  }

  #quad(cell: Cell, a: Corner, b: Corner, c: Corner, d: Corner): this {
    const first = this.#positions.length / 3;
    const [second, third, fourth] = [first + 1, first + 2, first + 3];
    if (this.#under) this.#faces.push(first, second, third, first, third, fourth);
    this.#faces.push(first, third, second, first, fourth, third);
    this.#corner(cell, a);
    this.#corner(cell, b);
    this.#corner(cell, c);
    this.#corner(cell, d);
    return this;
  }

  #corner(cell: Cell, { at, light, u, v, tint }: Corner): void {
    this.#positions.push(at.x, at.y, at.z);
    this.#normals.push(light.x, light.y, light.z);
    const [across, along] = onSheet(cell, u, v);
    this.#uvs.push(across, along);
    const { shade, warm = 0 } = tint;
    this.#colors.push(shade * (1 + warm), shade * (1 + warm * 0.3), shade * (1 - warm));
  }
}
