import {
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  OctahedronGeometry,
  Quaternion,
  Vector3,
} from 'three';

const GRAVITY = 9.8;
/** None is in the air for longer than this, in seconds. */
const LONGEST = 1.6;
const UP = new Vector3(0, 1, 0);
/** Kept for each drop: where it set out and how fast, how low it falls, its size, and its birth. */
const FIELDS = 9;

/**
 * Drops of water that fly in an arc and fall back, for a splash, a mouthful that is spat out, and
 * clothes that are wrung. A fixed pool in one draw call: where each of them is follows from the
 * clock, and the oldest makes way for a new one.
 */
export class WaterDrops {
  readonly object: InstancedMesh;
  readonly #count: number;
  readonly #random: () => number;
  readonly #drops: Float64Array;
  readonly #matrix = new Matrix4();
  readonly #turn = new Quaternion();
  readonly #at = new Vector3();
  readonly #flight = new Vector3();
  readonly #size = new Vector3();
  #next = 0;
  #time = 0;

  constructor(random: () => number, count: number, color: string) {
    this.#random = random;
    this.#count = count;
    this.#drops = new Float64Array(count * FIELDS).fill(-1e6);
    this.object = new InstancedMesh(
      new OctahedronGeometry(1, 1).scale(0.8, 1.35, 0.8),
      new MeshBasicMaterial({ color }),
      count,
    );
    this.object.name = 'water-drops';
    this.object.frustumCulled = false;
    this.object.count = 0;
    this.object.visible = false;
  }

  /** One drop, so fast that way. It is gone where it gets down to `floor`. */
  fling(from: Vector3, flight: Vector3, size: number, floor: number): void {
    const at = this.#next * FIELDS;
    this.#next = (this.#next + 1) % this.#count;
    this.#drops.set(
      [from.x, from.y, from.z, flight.x, flight.y, flight.z, floor, size, this.#time],
      at,
    );
  }

  /** A splash: up and out all round, those that go highest close to its middle. */
  burst(x: number, y: number, z: number, count: number, force: number): void {
    const [from, flight] = [this.#at, this.#flight];
    for (let drop = 0; drop < count; drop += 1) {
      const angle = this.#random() * Math.PI * 2;
      const out = this.#random();
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      from.set(x + cos * 0.24 * out, y, z + sin * 0.24 * out);
      const speed = force * (0.35 + out * 0.8);
      flight.set(cos * speed, force * (1.75 - out * 0.85 + this.#random() * 0.5), sin * speed);
      this.fling(from, flight, 0.022 + this.#random() ** 2 * 0.045, y - 0.05);
    }
  }

  step(dt: number): void {
    this.#time += dt;
  }

  update(): void {
    const drops = this.#drops;
    let shown = 0;
    for (let drop = 0; drop < this.#count; drop += 1) {
      const at = drop * FIELDS;
      const age = this.#time - (drops[at + 8] ?? 0);
      if (age < 0 || age > LONGEST) continue;
      const y = (drops[at + 1] ?? 0) + (drops[at + 4] ?? 0) * age - (GRAVITY * age * age) / 2;
      if (y < (drops[at + 6] ?? 0)) continue;
      const [flightX, flightZ] = [drops[at + 3] ?? 0, drops[at + 5] ?? 0];
      this.#at.set((drops[at] ?? 0) + flightX * age, y, (drops[at + 2] ?? 0) + flightZ * age);
      this.#flight.set(flightX, (drops[at + 4] ?? 0) - GRAVITY * age, flightZ);
      const fast = Math.min(this.#flight.length() * 0.16, 0.9);
      this.#turn.setFromUnitVectors(UP, this.#flight.normalize());
      const size = drops[at + 7] ?? 0;
      this.#size.set(size, size * (1 + fast), size);
      this.object.setMatrixAt(shown, this.#matrix.compose(this.#at, this.#turn, this.#size));
      shown += 1;
    }
    this.object.count = shown;
    this.object.visible = shown > 0;
    if (shown > 0) this.object.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    this.#drops.fill(-1e6);
  }
}
