import {
  CatmullRomCurve3,
  Euler,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type DataTexture,
  type Object3D,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import type { HeistPlace } from '../../pastimes/heist/HeistPlace';
import { LooseThings } from './LooseThings';

const SEED = 67;
const TWIGS = 9;
const LEAVES = 16;
/** Half the width of the hole, where the twigs grow from. */
const EDGE = 0.6;
const LEAF = { falls: 0.55, lives: 1.9 } as const;
/** So long a twig goes on trembling that somebody has brushed against. */
const TREMBLES = 1.1;

interface Twig {
  readonly turn: Euler;
  readonly side: -1 | 1;
  readonly beat: number;
}
interface Leaf {
  readonly at: Vector3;
  readonly speed: Vector3;
  readonly spin: Vector3;
  age: number;
}

/**
 * What hangs into the hole in the hedge: twigs from both sides that whoever crawls through pushes
 * aside, and that tremble behind them; and a few leaves that they tear off.
 */
export class HoleView {
  readonly #things: LooseThings;
  readonly #twigs: readonly Twig[];
  readonly #leaves: readonly Leaf[];
  readonly #random = createRandom(SEED);
  readonly #middle: Vector3;
  #time = 0;
  /** How far the twigs are pushed aside, and since when nobody has been at them. */
  #pushed = 0;
  #since = Infinity;
  #next = 0;
  #owed = 0;

  constructor({ hole }: HeistPlace, floorAt: (x: number, z: number) => number, tones: DataTexture) {
    const random = this.#random;
    const [x, z] = [(hole.inside.x + hole.outside.x) / 2, (hole.inside.z + hole.outside.z) / 2];
    this.#middle = new Vector3(x, floorAt(x, z), z);
    this.#things = new LooseThings(
      'heist-hole',
      [
        ...Array.from({ length: TWIGS }, (_, index) => ({
          geometry: createTwig(random, index < 4 ? 0.74 : 0.42),
          line: 0.007,
        })),
        ...Array.from({ length: LEAVES }, () => ({ geometry: createLeaf(random), line: 0.004 })),
      ],
      tones,
    );
    this.#twigs = Array.from({ length: TWIGS }, (_, index) => {
      const side = index % 2 ? 1 : -1;
      // The first four bow over the hole from both sides; the others stick into it farther down.
      const high = index < 4;
      const up = high ? 0.74 + random() * 0.1 : 0.16 + ((index - 4) / (TWIGS - 4)) * 0.56;
      const twig = this.#things.at(index);
      twig.position.set(x + side * EDGE, this.#middle.y + up, z + (random() - 0.5) * 0.5);
      const rise = high ? 0.42 + random() * 0.2 : (random() - 0.4) * 0.5;
      const turn = new Euler(0, side > 0 ? Math.PI : 0, rise, 'YXZ');
      turn.y += (random() - 0.5) * 0.9;
      twig.rotation.copy(turn);
      return { turn, side, beat: 13 + random() * 7 };
    });
    this.#leaves = Array.from({ length: LEAVES }, (_, index) => {
      this.#things.hide(TWIGS + index);
      return { at: new Vector3(), speed: new Vector3(), spin: new Vector3(), age: Infinity };
    });
  }

  get object(): Object3D {
    return this.#things.object;
  }

  setDetail(outline: boolean, shadow: boolean): void {
    this.#things.setDetail(outline, shadow);
  }

  /** One step: `share` is how deep in the hole somebody is, `speed` how fast they get on. */
  step(dt: number, share: number, speed: number): void {
    this.#time += dt;
    this.#since = share > 0.25 ? 0 : this.#since + dt;
    this.#pushed += (share - this.#pushed) * (1 - Math.exp(-(share > this.#pushed ? 14 : 5) * dt));
    // The faster they crawl, the more leaves it costs.
    this.#owed += share > 0.4 ? Math.min(speed, 2.4) * dt * 5.5 : 0;
    while (this.#owed >= 1) {
      this.#owed -= 1;
      this.#tear();
    }
    for (const leaf of this.#leaves) {
      if (leaf.age > LEAF.lives) continue;
      leaf.age += dt;
      const flutter = Math.sin(leaf.age * 7 + leaf.spin.z) * 0.5;
      leaf.speed.y = Math.max(leaf.speed.y - 5 * dt, -LEAF.falls);
      leaf.speed.x *= Math.exp(-2.2 * dt);
      leaf.speed.z *= Math.exp(-2.2 * dt);
      const floor = this.#middle.y + 0.012;
      if (leaf.at.y <= floor) continue;
      leaf.at.x += (leaf.speed.x + flutter * 0.4) * dt;
      leaf.at.z += leaf.speed.z * dt;
      leaf.at.y = Math.max(leaf.at.y + leaf.speed.y * dt, floor);
      leaf.spin.x += dt * 5;
      leaf.spin.y += dt * 3;
    }
  }

  update(): void {
    const trembles = Math.max(1 - this.#since / TREMBLES, 0) ** 2;
    this.#twigs.forEach(({ turn, side, beat }, index) => {
      const shake = Math.sin(this.#time * beat) * (0.02 + trembles * 0.15);
      const twig = this.#things.at(index);
      // Up and along the hedge, out of the way of whoever comes through.
      twig.rotation.set(turn.x, turn.y + this.#pushed * side * 0.5 + shake, turn.z + shake * 0.6);
      twig.rotation.z += this.#pushed * (index < 4 ? 0.34 : 0.1);
    });
    this.#leaves.forEach(({ at, spin, age }, index) => {
      const leaf = this.#things.at(TWIGS + index);
      leaf.position.copy(at);
      leaf.rotation.set(spin.x, spin.y, 0);
      leaf.scale.setScalar(Math.min(Math.max((LEAF.lives - age) * 4, 0), 1));
    });
  }

  dispose(): void {
    this.#things.dispose();
  }

  #tear(): void {
    const leaf = this.#leaves[this.#next];
    if (!leaf) return;
    this.#next = (this.#next + 1) % LEAVES;
    const random = this.#random;
    const side = random() < 0.5 ? -1 : 1;
    leaf.age = 0;
    leaf.at.copy(this.#middle);
    leaf.at.x += side * (0.25 + random() * 0.3);
    leaf.at.y += 0.35 + random() * 0.5;
    leaf.at.z += (random() - 0.5) * 0.5;
    leaf.speed.set(-side * random() * 0.8, 0.7 + random() * 1.1, (random() - 0.5) * 1.8);
    leaf.spin.set(random() * 6, random() * 6, random() * 6);
  }
}

/** A pointed leaf, folded a little along its middle, lying flat. */
function leafShape(size: number): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(size * 0.42, size * 0.4, 0, size);
  shape.quadraticCurveTo(-size * 0.42, size * 0.4, 0, 0);
  return new ShapeGeometry(shape, 3);
}

/** Drawn from both sides: the same leaf twice, back to back. */
function leaf(size: number, color: string, place: (part: BufferGeometry) => void): ColoredPart[] {
  return [0, Math.PI].map((turn) => {
    const geometry = leafShape(size)
      .rotateY(turn)
      .translate(0, 0, turn ? -0.002 : 0.002);
    place(geometry);
    return { geometry, color };
  });
}

const GREENS = ['#5F8F3E', '#7FA34C', '#416B33'] as const;

function createLeaf(random: () => number): BufferGeometry {
  const color = GREENS[Math.floor(random() * GREENS.length)] ?? GREENS[0];
  return mergeColoredParts(leaf(0.075 + random() * 0.03, color, () => undefined));
}

/** A twig that grows towards +X and bows down at its end, with leaves on both sides of it. */
function createTwig(random: () => number, length: number): BufferGeometry {
  const sag = -length * (0.12 + random() * 0.12);
  const way = new CatmullRomCurve3([
    new Vector3(-0.1, 0, 0),
    new Vector3(length * 0.45, -sag * 0.2, (random() - 0.5) * 0.06),
    new Vector3(length, sag, (random() - 0.5) * 0.1),
  ]);
  const parts: ColoredPart[] = [
    { geometry: new TubeGeometry(way, 6, 0.0105, 5), color: PALETTE.bark },
  ];
  const count = Math.round(length * 26);
  const at = new Vector3();
  for (let index = 0; index < count; index += 1) {
    way.getPoint(0.12 + (index / (count - 1)) * 0.88, at);
    const [side, tilt] = [index % 2 ? 1 : -1, (random() - 0.5) * 0.9];
    const color = GREENS[index % GREENS.length] ?? GREENS[0];
    parts.push(
      ...leaf(0.095 + random() * 0.045, color, (part) => {
        part
          .rotateX(side * (1 + random() * 0.01) + tilt)
          .rotateZ(-0.5)
          .translate(at.x, at.y, at.z);
      }),
    );
  }
  return mergeColoredParts(parts);
}
