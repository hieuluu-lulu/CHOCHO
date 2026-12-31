import { BufferGeometry, Float32BufferAttribute } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../../data/palette';
import { linearOf } from '../../../utils/linearOf';
import type { Spot } from '../terrain/Patches';

/**
 * What the ground is at a corner of it, for `createGroundMaterial`: how many meters in from the
 * edge of what is trodden bare it lies, negative where grass grows; how far in from that edge the
 * wheels run, 0 for none; and how far in the grass begins again that grows between them, 0 for none.
 */
export type Lay = readonly [into: number, rut: number, middle: number];

/** Grass, far from any path. */
export const GRASS: Lay = [-9, 0, 0];

/** One corner of the ground. */
export interface Corner {
  readonly at: Spot;
  readonly lay?: Lay;
  /** The colour of what is bare here, if it is not earth: the sand of a shore. */
  readonly tint?: string;
}

/** Where the ground bends by less than this, in radians, it is lit as one soft curve. */
const CREASE = 0.55;

/** Collects pieces of ground that face up. */
export class Soil {
  readonly #positions: number[] = [];
  readonly #lays: number[] = [];
  readonly #colors: number[] = [];
  readonly #earth = linearOf(PALETTE.earthPath);

  get isEmpty(): boolean {
    return this.#positions.length === 0;
  }

  triangle(a: Corner, b: Corner, c: Corner): this {
    // Seen from above the corners have to run anticlockwise.
    const [p, q, r] = [a.at, b.at, c.at];
    const area = (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]);
    this.#corner(a);
    this.#corner(area < 0 ? b : c);
    this.#corner(area < 0 ? c : b);
    return this;
  }

  #corner({ at, lay = GRASS, tint = PALETTE.earthPath }: Corner): void {
    this.#positions.push(at[0], at[1], at[2]);
    this.#lays.push(lay[0], lay[1], lay[2]);
    // As a share of the colour that the earth is painted in.
    const color = linearOf(tint);
    const earth = this.#earth;
    this.#colors.push(color[0] / earth[0], color[1] / earth[1], color[2] / earth[2]);
  }

  quad(a: Corner, b: Corner, c: Corner, d: Corner): this {
    return this.triangle(a, b, c).triangle(a, c, d);
  }

  /** `curved` ground is lit softly across its bends; level ground has none. */
  build(curved = true): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('lay', new Float32BufferAttribute(this.#lays, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#colors, 3));
    if (curved) return toCreasedNormals(geometry, CREASE);
    geometry.computeVertexNormals();
    return geometry;
  }
}
