import { IcosahedronGeometry, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';

/** How many puffs there are at once; the oldest makes way for a new one. */
const COUNT = 40;
/** How long a puff lives, in seconds, and how far it rises in that time, in meters. */
const STEADY: { readonly life: number; readonly rise: number } = { life: 0.5, rise: 0.28 };
/** Dry earth, a little lighter than the lanes, so that it shows on them. */
const DUST = '#E6D3A8';

/**
 * Small clouds of dust: kicked up by running feet, by paws, by a landing and by a bicycle that
 * meets a wall. A fixed pool of little balls in one draw call, which grow, rise and shrink away;
 * nothing is made or thrown away while playing, and nothing is see-through.
 */
export class DustPuffs {
  readonly object: InstancedMesh;
  readonly #pose = new Object3D();
  /** Per puff: where it began, which way it drifts, how big it gets and when it was born. */
  readonly #x = new Float32Array(COUNT);
  readonly #y = new Float32Array(COUNT);
  readonly #z = new Float32Array(COUNT);
  readonly #driftX = new Float32Array(COUNT);
  readonly #driftZ = new Float32Array(COUNT);
  readonly #size = new Float32Array(COUNT);
  readonly #born = new Float32Array(COUNT).fill(-Infinity);
  readonly #random: () => number;
  readonly #life: number;
  readonly #rise: number;
  #next = 0;
  #time = 0;

  /**
   * `random` scatters the puffs of a burst; a seeded one makes every burst repeatable. In another
   * colour they are drops of water, or, if they live longer and rise higher, steam.
   */
  constructor(random: () => number, color = DUST, { life, rise } = STEADY) {
    this.#random = random;
    [this.#life, this.#rise] = [life, rise];
    this.object = new InstancedMesh(
      new IcosahedronGeometry(1, 1),
      new MeshBasicMaterial({ color }),
      COUNT,
    );
    this.object.name = 'dust';
    // Puffs are anywhere the player and the dogs are.
    this.object.frustumCulled = false;
    this.object.visible = false;
    const hidden = this.#pose;
    hidden.scale.setScalar(0);
    hidden.updateMatrix();
    for (let index = 0; index < COUNT; index += 1) this.object.setMatrixAt(index, hidden.matrix);
  }

  /** How many puffs are in the air. */
  get active(): number {
    let active = 0;
    for (const born of this.#born) if (this.#time - born < this.#life) active += 1;
    return active;
  }

  /** A burst of `count` puffs at a spot on the ground, each about `size` meters across. */
  burst(x: number, y: number, z: number, count: number, size: number): void {
    for (let puff = 0; puff < count; puff += 1) {
      const index = this.#next;
      this.#next = (this.#next + 1) % COUNT;
      const angle = this.#random() * Math.PI * 2;
      const reach = size * (0.4 + this.#random() * 0.8);
      this.#x[index] = x;
      this.#y[index] = y + size * 0.4;
      this.#z[index] = z;
      this.#driftX[index] = Math.cos(angle) * reach;
      this.#driftZ[index] = Math.sin(angle) * reach;
      this.#size[index] = size * (0.35 + this.#random() * 0.3);
      this.#born[index] = this.#time;
    }
  }

  /** One simulation step: the puffs in the air get older. */
  step(dt: number): void {
    this.#time += dt;
  }

  /** Poses every puff as old as it is now. */
  update(): void {
    const time = this.#time;
    const pose = this.#pose;
    let any = false;
    for (let index = 0; index < COUNT; index += 1) {
      const age = (time - (this.#born[index] ?? -Infinity)) / this.#life;
      const alive = age >= 0 && age < 1;
      any ||= alive;
      // Out fast and slower and slower; up all the while; largest a third of the way through.
      const out = alive ? 1 - (1 - age) * (1 - age) : 0;
      const swell = alive ? Math.sin(Math.min(age * 1.5, 1) * Math.PI * 0.5) * (1 - age * age) : 0;
      pose.position.set(
        (this.#x[index] ?? 0) + (this.#driftX[index] ?? 0) * out,
        (this.#y[index] ?? 0) + this.#rise * out,
        (this.#z[index] ?? 0) + (this.#driftZ[index] ?? 0) * out,
      );
      pose.scale.setScalar((this.#size[index] ?? 0) * swell);
      pose.updateMatrix();
      this.object.setMatrixAt(index, pose.matrix);
    }
    this.object.visible = any;
    if (any) this.object.instanceMatrix.needsUpdate = true;
  }

  /** Nothing is left in the air, e.g. after the player was put back at the spawn. */
  clear(): void {
    this.#born.fill(-Infinity);
  }
}
