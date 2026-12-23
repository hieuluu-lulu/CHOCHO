import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

export type Spot = readonly [x: number, y: number, z: number];

/** Collects triangles that face up, each in a tone of its own between two colours. */
export class Patches {
  readonly #positions: number[] = [];
  readonly #colors: number[] = [];
  readonly #random: () => number;
  readonly #from = new Color();
  readonly #to = new Color();

  constructor(random: () => number) {
    this.#random = random;
  }

  get isEmpty(): boolean {
    return this.#positions.length === 0;
  }

  triangle(a: Spot, b: Spot, c: Spot, one: string, other: string): void {
    // Seen from above the corners have to run anticlockwise.
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
    const [second, third] = area < 0 ? [b, c] : [c, b];
    this.#push(a, second, third, one, other);
  }

  quad(a: Spot, b: Spot, c: Spot, d: Spot, one: string, other: string): void {
    this.triangle(a, b, c, one, other);
    this.triangle(a, c, d, one, other);
  }

  /** An upright face, its corners listed anticlockwise as seen from the side it shows to. */
  wall(corners: readonly Spot[], one: string, other: string): void {
    const [first, ...rest] = corners;
    if (!first) return;
    for (let corner = 0; corner + 1 < rest.length; corner += 1) {
      const [second, third] = [rest[corner], rest[corner + 1]];
      if (second && third) this.#push(first, second, third, one, other);
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  #push(a: Spot, b: Spot, c: Spot, one: string, other: string): void {
    this.#positions.push(...a, ...b, ...c);
    const { r, g, b: blue } = this.#from.set(one).lerp(this.#to.set(other), this.#random());
    for (let corner = 0; corner < 3; corner += 1) this.#colors.push(r, g, blue);
  }
}
