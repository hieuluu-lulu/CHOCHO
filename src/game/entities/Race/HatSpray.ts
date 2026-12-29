import {
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';

/** So many drops fly out of one hat, and are down again after at most so long. */
const DROPS = 64;
const FLIES = 0.95;
const GRAVITY = 9.8;
const UP = new Vector3(0, 1, 0);
/** How fast they leave it, ahead and up; the slowest of them half as fast as that. */
const SPEED = { ahead: 3.3, up: 3.1, aside: 0.95 } as const;
const GOLDEN = 0.618034;

/** One hat full of water in the air: where it was flung, which way, and how long ago. */
export interface Fling {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly age: number;
}

/**
 * The river, by the hatful: what people on the bank fling at the boats. Where each drop is follows
 * from how long ago it was, so there is nothing to keep.
 */
export class HatSpray {
  readonly object: InstancedMesh;
  readonly #matrix = new Matrix4();
  readonly #turn = new Quaternion();
  readonly #at = new Vector3();
  readonly #flight = new Vector3();
  readonly #size = new Vector3();
  #shown = 0;

  constructor(hats: number) {
    this.object = new InstancedMesh(
      new IcosahedronGeometry(0.0145, 1).scale(1, 1.9, 1),
      new MeshBasicMaterial({ color: '#E4F5F8', transparent: true, opacity: 0.9 }),
      Math.max(hats, 1) * DROPS,
    );
    this.object.name = 'hat-spray';
    this.object.frustumCulled = false;
    this.object.count = 0;
    this.object.visible = false;
  }

  begin(): void {
    this.#shown = 0;
  }

  add({ x, y, z, yaw, age }: Fling): void {
    if (age < 0 || age > FLIES) return;
    const [ahead, aside] = [-Math.sin(yaw), Math.cos(yaw)];
    const [deep, across] = [-Math.cos(yaw), -Math.sin(yaw)];
    for (let drop = 0; drop < DROPS; drop += 1) {
      const [one, two] = [(drop * GOLDEN) % 1, (drop * 0.754878 + 0.31) % 1];
      const push = SPEED.ahead * (0.55 + one * 0.55);
      const side = (two - 0.5) * 2 * SPEED.aside;
      const rise = SPEED.up * (0.5 + ((one * 7.3 + two) % 1) * 0.55);
      this.#flight.set(ahead * push + aside * side, rise, deep * push + across * side);
      this.#at.set(x, y, z).addScaledVector(this.#flight, age);
      this.#at.y -= (GRAVITY * age * age) / 2;
      if (this.#at.y < 0.03) continue;
      this.#flight.y -= GRAVITY * age;
      this.#turn.setFromUnitVectors(UP, this.#flight.normalize());
      this.#size.setScalar(0.55 + ((one * 5.1 + two * 3.7) % 1) ** 2 * 1.35);
      this.#matrix.compose(this.#at, this.#turn, this.#size);
      this.object.setMatrixAt(this.#shown, this.#matrix);
      this.#shown += 1;
    }
  }

  end(): void {
    this.object.count = this.#shown;
    this.object.visible = this.#shown > 0;
    if (this.#shown > 0) this.object.instanceMatrix.needsUpdate = true;
  }
}
