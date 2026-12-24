import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshToonMaterial,
  Vector3,
  type ColorRepresentation,
  type DataTexture,
} from 'three';

const ALONG = 9;
const ACROSS = 6;
/** Half as wide as this where it is still a pair of shorts, and where the teeth are. */
const WIDE = 0.092;
const NARROW = 0.02;
/** How deep the folds are that run from the teeth into the cloth. */
const FOLD = 0.011;

/**
 * The seat of a pair of shorts with a dog at the other end: cloth pulled out into a tent, broad
 * at the shorts, gathered between the teeth, with folds that run along the pull. Its corners are
 * set anew for every frame in which it is seen.
 */
export class StretchedCloth {
  readonly object: Mesh<BufferGeometry, MeshToonMaterial>;
  readonly #places: BufferAttribute;
  readonly #along = new Vector3();
  readonly #side = new Vector3();
  readonly #up = new Vector3();

  /** `tones` is the shared shading ramp; it stays the caller's to dispose. */
  constructor(tones: DataTexture) {
    const geometry = new BufferGeometry();
    const wide = ACROSS + 1;
    const count = (ALONG + 1) * wide;
    this.#places = new BufferAttribute(new Float32Array(count * 3), 3);
    geometry.setAttribute('position', this.#places);
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3));
    const corners: number[] = [];
    for (let row = 0; row < ALONG; row += 1)
      for (let column = 0; column < ACROSS; column += 1) {
        const at = row * wide + column;
        corners.push(at, at + 1, at + wide, at + 1, at + wide + 1, at + wide);
      }
    geometry.setIndex(corners);
    this.object = new Mesh(
      geometry,
      new MeshToonMaterial({ gradientMap: tones, side: DoubleSide }),
    );
    this.object.name = 'stretched-cloth';
    // It is where the player is, who is always looked at.
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  /** The colour of the shorts it is a part of. */
  dye(color: ColorRepresentation): void {
    this.object.material.color.set(color);
  }

  /** Pulls it out from a spot on the shorts to the teeth, both in the world. `time` shakes it. */
  stretch(from: Vector3, to: Vector3, time: number): void {
    const [along, side, up] = [this.#along, this.#side, this.#up];
    along.subVectors(to, from);
    const length = Math.max(along.length(), 1e-3);
    along.divideScalar(length);
    // Across the pull and level; and what is up for the cloth between the two.
    side.set(along.z, 0, -along.x).normalize();
    up.crossVectors(along, side);
    if (up.y < 0) up.negate();
    let corner = 0;
    for (let row = 0; row <= ALONG; row += 1) {
      const pulled = row / ALONG;
      const half = NARROW + (WIDE - NARROW) * (1 - pulled) ** 1.7;
      const flap = Math.sin(time * 31 - pulled * 5) * 0.012 * Math.sin(pulled * Math.PI);
      for (let column = 0; column <= ACROSS; column += 1) {
        const across = (column / ACROSS) * 2 - 1;
        const fold = Math.cos(across * Math.PI * 2) * FOLD * (0.35 + 0.65 * pulled);
        // Bent over like the seat it comes from, and slack along its edges.
        const lift = fold + flap - across * across * half * 0.85;
        const sideways = across * half;
        const forth = pulled * length;
        this.#places.setXYZ(
          corner,
          from.x + along.x * forth + side.x * sideways + up.x * lift,
          from.y + along.y * forth + side.y * sideways + up.y * lift,
          from.z + along.z * forth + side.z * sideways + up.z * lift,
        );
        corner += 1;
      }
    }
    this.#places.needsUpdate = true;
    this.object.geometry.computeVertexNormals();
  }
}
