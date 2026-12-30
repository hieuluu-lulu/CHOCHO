import {
  CircleGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';

const COUNT = 72;
/** How long the sun takes to dry one, in seconds, and how long it stays as it is before that. */
const [DRIES, STAYS] = [9, 4];
const UP = new Vector3(0, 1, 0);

/** Wet footprints, and the puddle under whoever stands there and drips: they shrink as they dry. */
export class WetPrints {
  readonly object: InstancedMesh;
  readonly #places = new Float64Array(COUNT * 7).fill(-1e6);
  readonly #matrix = new Matrix4();
  readonly #turn = new Quaternion();
  readonly #at = new Vector3();
  readonly #size = new Vector3();
  #next = 0;
  #time = 0;

  constructor() {
    this.object = new InstancedMesh(
      new CircleGeometry(1, 18).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({
        ...{ color: '#4A3A22', transparent: true, opacity: 0.34 },
        // On the ground, and never fighting with it for the same place.
        ...{ depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 },
      }),
      COUNT,
    );
    this.object.name = 'wet-prints';
    this.object.frustumCulled = false;
    this.object.count = 0;
    this.object.visible = false;
  }

  /** One print, so long and so wide, that points the way of `yaw`. */
  add(x: number, y: number, z: number, yaw: number, long: number, wide: number): void {
    this.#places.set([x, y, z, yaw, long, wide, this.#time], this.#next * 7);
    this.#next = (this.#next + 1) % COUNT;
  }

  step(dt: number): void {
    this.#time += dt;
  }

  update(): void {
    const places = this.#places;
    let shown = 0;
    for (let print = 0; print < COUNT; print += 1) {
      const at = print * 7;
      const age = this.#time - (places[at + 6] ?? 0);
      if (age > STAYS + DRIES) continue;
      const left = 1 - Math.max(age - STAYS, 0) / DRIES;
      this.#at.set(places[at] ?? 0, (places[at + 1] ?? 0) + 0.018, places[at + 2] ?? 0);
      this.#turn.setFromAxisAngle(UP, places[at + 3] ?? 0);
      this.#size.set((places[at + 5] ?? 0) * left, 1, (places[at + 4] ?? 0) * left);
      this.object.setMatrixAt(shown, this.#matrix.compose(this.#at, this.#turn, this.#size));
      shown += 1;
    }
    this.object.count = shown;
    this.object.visible = shown > 0;
    if (shown > 0) this.object.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    this.#places.fill(-1e6);
  }
}
