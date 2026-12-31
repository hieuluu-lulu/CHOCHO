import { Color, IcosahedronGeometry, InstancedMesh, MeshLambertMaterial, Object3D } from 'three';
import { PALETTE } from '../../../data/palette';
import type { StuffSounds } from './StuffSounds';
import { BRAN, GRAIN } from './toolShapes';

/** So many little things are in the air, or lie about, at once; the oldest makes way for a new one. */
const COUNT = 220;
const GRAVITY = 9.8;

interface Stuff {
  readonly colors: readonly string[];
  /** How large one of it is, to the side, up and along, in meters. */
  readonly size: readonly [number, number, number];
  /** How much of the pull of the earth it feels, and how much the air slows it down in a second. */
  readonly falls: number;
  readonly drag: number;
  /** For how many seconds it lies there once it is down. */
  readonly lies: number;
}

/** What flies about while one looks after animals. */
export const STUFF = {
  grain: {
    colors: [GRAIN, '#E3C468', '#F8EBB4'],
    ...{ size: [0.011, 0.008, 0.02], falls: 1, drag: 0.5, lies: 8 },
  },
  bran: {
    colors: [BRAN, '#A97F42', '#DDBB7C', PALETTE.leafGreen],
    ...{ size: [0.024, 0.016, 0.024], falls: 1, drag: 0.4, lies: 0.4 },
  },
  water: {
    colors: ['#CDEBF0', '#A5D6E0', '#E9F7F9'],
    ...{ size: [0.013, 0.021, 0.013], falls: 1, drag: 0.3, lies: 0.12 },
  },
  lather: {
    colors: ['#FFFFFF', '#F1F8FB', '#E4F1F6'],
    ...{ size: [0.026, 0.026, 0.026], falls: 0.16, drag: 2.6, lies: 0.9 },
  },
  mud: {
    colors: ['#6B4B33', '#7F5A3C', '#5A3F2B'],
    ...{ size: [0.03, 0.022, 0.03], falls: 1, drag: 0.5, lies: 2.6 },
  },
  straw: {
    colors: [PALETTE.straw, PALETTE.strawShade, '#F0D98A'],
    ...{ size: [0.005, 0.005, 0.045], falls: 0.3, drag: 2.4, lies: 2.2 },
  },
  down: {
    colors: ['#FFFFFF', '#F3E6CF', '#E7D3B0'],
    ...{ size: [0.012, 0.006, 0.034], falls: 0.1, drag: 3, lies: 1.6 },
  },
  dust: {
    colors: ['#C9AC7E', '#B8986A', '#DBC398'],
    ...{ size: [0.024, 0.018, 0.024], falls: 0.14, drag: 3.2, lies: 0.25 },
  },
} as const satisfies Record<string, Stuff>;
export type StuffId = keyof typeof STUFF;

/** One handful: where it starts, how fast it flies, and how much each piece goes its own way. */
export interface Throw {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** In meters, and in meters per second. */
  apart: number;
  spread: number;
  /** The ground on which it comes to lie. */
  floor: number;
}

/** So much of its life something shrinks away at its end, in seconds. */
const FADES = 0.35;
/** What never comes down is gone after so long. */
const LONGEST = 4;

/**
 * Grain, bran, water, lather, mud, dust and straw: a fixed pool of small pieces in one draw call, which fly,
 * fall, lie on the ground for a while and are gone. Nothing is made or thrown away while playing.
 */
export class Scatter {
  readonly object: InstancedMesh;
  readonly #random: () => number;
  readonly #sounds: StuffSounds | null;
  readonly #kind: (Stuff | null)[] = Array.from({ length: COUNT }, () => null);
  readonly #at = new Float32Array(COUNT * 3);
  readonly #speed = new Float32Array(COUNT * 3);
  readonly #floor = new Float32Array(COUNT);
  readonly #turn = new Float32Array(COUNT);
  readonly #large = new Float32Array(COUNT);
  /** How long each has been there, and since when it lies; below 0: it still flies. */
  readonly #age = new Float32Array(COUNT);
  readonly #lain = new Float32Array(COUNT);
  readonly #pose = new Object3D();
  readonly #color = new Color();
  #next = 0;
  #active = 0;

  constructor(random: () => number, sounds: StuffSounds | null = null) {
    this.#random = random;
    this.#sounds = sounds;
    this.object = new InstancedMesh(
      new IcosahedronGeometry(1, 0),
      new MeshLambertMaterial(),
      COUNT,
    );
    this.object.name = 'scatter';
    this.object.frustumCulled = false;
    this.object.visible = false;
    this.#pose.scale.setScalar(0);
    this.#pose.updateMatrix();
    for (let index = 0; index < COUNT; index += 1) {
      this.object.setMatrixAt(index, this.#pose.matrix);
      this.object.setColorAt(index, this.#color);
    }
  }

  /** How many pieces fly or lie about. */
  get active(): number {
    return this.#active;
  }

  /** So many pieces of it are thrown. */
  fling(what: StuffId, count: number, from: Readonly<Throw>): void {
    if (count > 0) this.#sounds?.flies(what, from);
    const kind: Stuff = STUFF[what];
    const random = this.#random;
    const own = (size: number): number => (random() + random() - 1) * size;
    for (let piece = 0; piece < count; piece += 1) {
      const index = this.#next;
      this.#next = (index + 1) % COUNT;
      this.#kind[index] = kind;
      const at = index * 3;
      this.#at[at] = from.x + own(from.apart);
      this.#at[at + 1] = from.y + own(from.apart);
      this.#at[at + 2] = from.z + own(from.apart);
      this.#speed[at] = from.vx + own(from.spread);
      this.#speed[at + 1] = from.vy + own(from.spread);
      this.#speed[at + 2] = from.vz + own(from.spread);
      this.#floor[index] = from.floor;
      this.#turn[index] = random() * Math.PI * 2;
      this.#large[index] = 0.7 + random() * 0.65;
      this.#age[index] = 0;
      this.#lain[index] = -1;
      const color = kind.colors[Math.floor(random() * kind.colors.length)] ?? kind.colors[0];
      if (color) this.object.setColorAt(index, this.#color.set(color));
    }
    if (count > 0 && this.object.instanceColor) this.object.instanceColor.needsUpdate = true;
  }

  /** One simulation step: whatever is in the air falls, and what lies there gets less. */
  step(dt: number): void {
    this.#sounds?.step(dt);
    let active = 0;
    for (let index = 0; index < COUNT; index += 1) {
      const kind = this.#kind[index];
      if (!kind) continue;
      const age = (this.#age[index] ?? 0) + dt;
      this.#age[index] = age;
      const lain = this.#lain[index] ?? -1;
      if (lain >= 0) this.#lain[index] = lain + dt;
      else this.#fly(index, kind, dt);
      if (lain > kind.lies || (lain < 0 && age > LONGEST)) this.#kind[index] = null;
      else active += 1;
    }
    this.#active = active;
  }

  /** Poses every piece where it is now. */
  update(): void {
    // One picture more after the last one is gone, to take it out of the picture.
    if (this.#active === 0 && !this.object.visible) return;
    const pose = this.#pose;
    for (let index = 0; index < COUNT; index += 1) {
      const kind = this.#kind[index];
      if (!kind) pose.scale.setScalar(0);
      else {
        const lain = this.#lain[index] ?? -1;
        const left = lain < 0 ? 1 : Math.min((kind.lies - lain) / Math.min(FADES, kind.lies), 1);
        const large = (this.#large[index] ?? 1) * Math.max(left, 0);
        const [wide, high, long] = kind.size;
        const at = index * 3;
        pose.position.set(this.#at[at] ?? 0, this.#at[at + 1] ?? 0, this.#at[at + 2] ?? 0);
        const turn = this.#turn[index] ?? 0;
        const tumbles = lain < 0 ? (this.#age[index] ?? 0) * 9 + turn : 0;
        pose.rotation.set(tumbles, turn, 0);
        pose.scale.set(wide * large, high * large, long * large);
      }
      pose.updateMatrix();
      this.object.setMatrixAt(index, pose.matrix);
    }
    this.object.instanceMatrix.needsUpdate = true;
    this.object.visible = this.#active > 0;
  }

  /** Nothing is left of any of it. */
  clear(): void {
    this.#kind.fill(null);
    this.#active = 0;
  }

  dispose(): void {
    this.object.geometry.dispose();
    (this.object.material as MeshLambertMaterial).dispose();
    this.object.dispose();
  }

  #fly(index: number, { falls, drag, size }: Stuff, dt: number): void {
    const at = index * 3;
    const keeps = Math.max(1 - drag * dt, 0);
    const vx = (this.#speed[at] ?? 0) * keeps;
    const vy = (this.#speed[at + 1] ?? 0) * keeps - GRAVITY * falls * dt;
    const vz = (this.#speed[at + 2] ?? 0) * keeps;
    [this.#speed[at], this.#speed[at + 1], this.#speed[at + 2]] = [vx, vy, vz];
    this.#at[at] = (this.#at[at] ?? 0) + vx * dt;
    this.#at[at + 2] = (this.#at[at + 2] ?? 0) + vz * dt;
    const y = (this.#at[at + 1] ?? 0) + vy * dt;
    const floor = (this.#floor[index] ?? 0) + size[1];
    this.#at[at + 1] = Math.max(y, floor);
    if (y <= floor) this.#lain[index] = 0;
  }
}
