import {
  Color,
  DoubleSide,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
} from 'three';

const COUNT = 90;
/** How long a scrap of paper is in the air, in seconds, and how it flies. */
const LIFE = 2.4;
const FLIGHT = { up: 2.6, out: 1.5, drag: 2.2, fall: 0.75 } as const;
const COLORS = ['#E2342B', '#FFC52E', '#FF8FA3', '#1E9A5B', '#FFF6E4'] as const;

/** Scraps of coloured paper that shoot up, slow down and flutter to the ground. One draw call. */
export class Confetti {
  readonly object: InstancedMesh;
  readonly #random: () => number;
  readonly #pose = new Object3D();
  /** Per scrap: where from, how it flies, how it turns, and when it was thrown. */
  readonly #from = new Float32Array(COUNT * 3);
  readonly #way = new Float32Array(COUNT * 3);
  readonly #spin = new Float32Array(COUNT);
  readonly #born = new Float32Array(COUNT).fill(-Infinity);
  #next = 0;
  #time = 0;

  constructor(random: () => number) {
    this.#random = random;
    this.object = new InstancedMesh(
      new PlaneGeometry(0.055, 0.035),
      new MeshBasicMaterial({ side: DoubleSide }),
      COUNT,
    );
    this.object.name = 'confetti';
    this.object.frustumCulled = false;
    this.object.visible = false;
    const color = new Color();
    for (let index = 0; index < COUNT; index += 1)
      this.object.setColorAt(index, color.set(COLORS[index % COLORS.length] ?? COLORS[0]));
  }

  burst(x: number, y: number, z: number, count: number): void {
    const random = this.#random;
    for (let scrap = 0; scrap < count; scrap += 1) {
      const index = this.#next;
      this.#next = (this.#next + 1) % COUNT;
      const angle = random() * Math.PI * 2;
      const out = FLIGHT.out * (0.3 + random());
      this.#from.set([x, y, z], index * 3);
      this.#way.set(
        [Math.cos(angle) * out, FLIGHT.up * (0.5 + random() * 0.7), Math.sin(angle) * out],
        index * 3,
      );
      this.#spin[index] = 4 + random() * 9;
      this.#born[index] = this.#time;
    }
  }

  step(dt: number): void {
    this.#time += dt;
  }

  update(): void {
    const pose = this.#pose;
    let any = false;
    for (let index = 0; index < COUNT; index += 1) {
      const age = this.#time - (this.#born[index] ?? -Infinity);
      const alive = age >= 0 && age < LIFE;
      any ||= alive;
      if (alive) {
        // Air holds paper back: what it has got soon is all that it gets.
        const flown = (1 - Math.exp(-FLIGHT.drag * age)) / FLIGHT.drag;
        const spin = (this.#spin[index] ?? 0) * age;
        const at = index * 3;
        pose.position.set(
          (this.#from[at] ?? 0) + (this.#way[at] ?? 0) * flown + Math.sin(spin * 0.6) * 0.06,
          (this.#from[at + 1] ?? 0) +
            (this.#way[at + 1] ?? 0) * flown -
            FLIGHT.fall * age * age * 0.5,
          (this.#from[at + 2] ?? 0) + (this.#way[at + 2] ?? 0) * flown,
        );
        pose.rotation.set(spin, spin * 0.7, spin * 0.3);
      }
      pose.scale.setScalar(alive ? Math.min((LIFE - age) * 4, 1) : 0);
      pose.updateMatrix();
      this.object.setMatrixAt(index, pose.matrix);
    }
    this.object.visible = any;
    if (any) this.object.instanceMatrix.needsUpdate = true;
  }
}
