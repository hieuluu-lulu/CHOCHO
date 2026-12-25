import {
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  Vector3,
} from 'three';

interface Ring {
  x: number;
  y: number;
  z: number;
  size: number;
  born: number;
}

/** Rings that spread on the water from wherever something touches it: one mesh for all of them. */
export class WaterRings {
  readonly object: InstancedMesh;
  readonly #rings: readonly Ring[];
  /** How long one lasts, in seconds, and how wide it gets, in meters. */
  readonly #life: number;
  readonly #reach: number;
  #next = 0;
  #time = 0;
  readonly #matrix = new Matrix4();
  readonly #position = new Vector3();
  readonly #level = new Quaternion();
  readonly #size = new Vector3();

  constructor(name: string, count: number, { time, size }: { time: number; size: number }) {
    this.#life = time;
    this.#reach = size;
    this.#rings = Array.from({ length: count }, () => ({ x: 0, y: 0, z: 0, size: 1, born: -99 }));
    this.object = new InstancedMesh(
      new RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: '#CFE6DF' }),
      count,
    );
    this.object.name = name;
    this.object.count = 0;
    // Wherever there is water.
    this.object.frustumCulled = false;
  }

  /** One begins here; `size` is its share of the full width. */
  add(x: number, y: number, z: number, size: number): void {
    const ring = this.#rings[this.#next];
    this.#next = (this.#next + 1) % this.#rings.length;
    if (ring) Object.assign(ring, { x, y, z, size, born: this.#time });
  }

  /** `levelAt` is how high the water stands, where that changes; the rings go up and down with it. */
  update(time: number, levelAt?: (x: number, z: number) => number): void {
    this.#time = time;
    let shown = 0;
    for (const ring of this.#rings) {
      const age = (time - ring.born) / this.#life;
      if (age < 0 || age >= 1) continue;
      const reach = ring.size * this.#reach * Math.sqrt(age);
      // It sinks back into the surface as it spreads.
      const level = levelAt?.(ring.x, ring.z) ?? ring.y;
      this.#position.set(ring.x, level + 0.024 - age * 0.02, ring.z);
      this.#matrix.compose(this.#position, this.#level, this.#size.set(reach, 1, reach));
      this.object.setMatrixAt(shown, this.#matrix);
      shown += 1;
    }
    this.object.count = shown;
    this.object.visible = shown > 0;
    if (shown > 0) this.object.instanceMatrix.needsUpdate = true;
  }
}
