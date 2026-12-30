import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
  MathUtils,
} from 'three';

const PIECES = 14;
const RIBBON = { height: 0.74, wide: 0.12, color: '#E2342B' } as const;
/** So long it takes from one foot of the arch to the other, and to come down once it is torn. */
const DRAWN = 0.7;
const FALLS = 1.1;

/**
 * The red ribbon across the finish. It is drawn from one foot of the arch to the other when
 * somebody is about to come in, tears where the first one goes through it, and what is left of it
 * flutters after them and hangs down at both sides.
 */
export class Ribbon {
  readonly object: Mesh<BufferGeometry, MeshLambertMaterial>;
  readonly #from: number;
  readonly #to: number;
  /** Seconds since it was put up, and since it was torn; and where that was. */
  #up = -1;
  #torn = -1;
  #at = 0;

  /** From one z to another at `x`; what is torn flies towards -X. */
  constructor(x: number, floor: number, from: number, to: number) {
    [this.#from, this.#to] = [from, to];
    const geometry = new BufferGeometry();
    const corners = (PIECES + 1) * 2 * 2;
    const positions = new Float32BufferAttribute(new Float32Array(corners * 3), 3);
    positions.setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', positions);
    const index: number[] = [];
    for (let half = 0; half < 2; half += 1)
      for (let piece = 0; piece < PIECES; piece += 1) {
        const at = half * (PIECES + 1) * 2 + piece * 2;
        index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
      }
    geometry.setIndex(index);
    this.object = new Mesh(
      geometry,
      new MeshLambertMaterial({ color: RIBBON.color, side: DoubleSide }),
    );
    this.object.name = 'race-ribbon';
    this.object.position.set(x, floor, 0);
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  get stands(): boolean {
    return this.#up >= 0 && this.#torn < 0;
  }

  /** Puts it up, for whoever comes first. */
  raise(): void {
    if (this.#up < 0) this.#up = 0;
  }

  /** Somebody goes through it, at this z. */
  tear(z: number): void {
    if (this.#up < 0 || this.#torn >= 0) return;
    this.#torn = 0;
    this.#at = MathUtils.clamp(z, this.#from + 0.6, this.#to - 0.6);
  }

  clear(): void {
    [this.#up, this.#torn] = [-1, -1];
  }

  step(dt: number): void {
    if (this.#up >= 0) this.#up += dt;
    if (this.#torn >= 0) this.#torn += dt;
  }

  update(time: number): void {
    this.object.visible = this.#up >= 0;
    if (!this.object.visible) return;
    const drawn = MathUtils.smoothstep(this.#up, 0, DRAWN);
    const middle = this.#torn >= 0 ? this.#at : (this.#from + this.#to) / 2;
    const end = this.#from + (this.#to - this.#from) * drawn;
    this.#lay(0, this.#from, Math.min(middle, end), time);
    // The other half begins at the other foot, and goes there last of all.
    this.#lay(1, Math.min(this.#to, end), Math.min(middle, end), time);
    this.object.geometry.getAttribute('position').needsUpdate = true;
    this.object.geometry.computeVertexNormals();
  }

  /** One half, from the foot that it is tied to as far as the middle. */
  #lay(half: number, foot: number, end: number, time: number): void {
    const positions = this.object.geometry.getAttribute('position');
    const torn = this.#torn;
    const fall = torn < 0 ? 0 : 1 - Math.exp((-torn / FALLS) * 2.4);
    // First it goes along with whoever has torn it.
    const flies = torn < 0 ? 0 : Math.sin(Math.min(torn / FALLS, 1) * Math.PI) * 0.8;
    const length = Math.abs(end - foot);
    const way = Math.sign(end - foot);
    let [x, y, z]: [number, number, number] = [0, RIBBON.height, foot];
    for (let piece = 0; piece <= PIECES; piece += 1) {
      const share = piece / PIECES;
      const wave = Math.sin(time * 7 - share * 7 + half * 2) * (0.012 + flies * 0.09) * share;
      const at = (half * (PIECES + 1) + piece) * 2;
      const twist = Math.sin(share * 5 + time * 4 + half) * 0.4 * Math.max(fall, 0.08);
      const [up, out] = [Math.cos(twist) * RIBBON.wide * 0.5, Math.sin(twist) * RIBBON.wide * 0.5];
      const sag = torn < 0 ? Math.sin(share * Math.PI * 0.5) * 0.035 : 0;
      positions.setXYZ(at, x + wave + out, Math.max(y - sag + up, 0.02), z);
      positions.setXYZ(at + 1, x + wave - out, Math.max(y - sag - up, 0.01), z);
      // The farther from the foot, the more of it hangs straight down.
      const drop = fall * Math.min(1.35, 0.5 + share * 1.6) * (1 - flies * 0.75);
      const step = length / PIECES;
      y = Math.max(y - Math.sin(drop) * step, 0.03);
      z += Math.cos(drop) * step * way * (1 - flies * 0.35);
      x -= flies * step * (0.55 + share * 0.5);
    }
  }
}
