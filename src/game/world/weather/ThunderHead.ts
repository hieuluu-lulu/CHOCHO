import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  DoubleSide,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { FAIR, type Weather } from './weather';

/** Heaps of cloud all over the sky, low ones farther off, and how large they are. */
const HEAPS = { count: 54, near: 18, far: 150, low: 25, high: 66, least: 19, spread: 15 } as const;
/** They come up on one side first, one after the other, and drift on the wind. */
const RISES = 0.55;
const DRIFT = 1.1;
/** How dark a cloud is underneath, and on the side that still has some light. */
const UNDERSIDE = '#333C47';
const EDGE = '#77838D';
/** Of how many puffs it is made, and how large they are against all of it. */
const PUFFS = { count: 9, large: 0.62, small: 0.3 } as const;
/** So many bolts to choose from; each stands so far off and is so high. */
const BOLTS = { shapes: 5, away: 132, high: 88 } as const;
/** Fainter than this the bolt itself is not to be seen any more. */
const FAINT = 0.05;

/**
 * The thunderhead: a deck of dark clouds that heaps up over whoever stands under it, and the bolt
 * that comes out of it. Two draw calls, and none in fair weather.
 */
export class ThunderHead {
  readonly object = new Group();
  readonly #deck: InstancedMesh<BufferGeometry, MeshBasicMaterial>;
  readonly #heaps: readonly Heap[];
  readonly #bolt: Mesh<BufferGeometry, MeshBasicMaterial>;
  /** Of each bolt: where it begins in the geometry, and how long it is. */
  readonly #ranges: readonly (readonly [from: number, count: number])[];
  readonly #pose = new Object3D();
  #gloom = -1;

  constructor(random: () => number) {
    this.#heaps = Array.from({ length: HEAPS.count }, (_, index) => {
      const share = (index + 0.5) / HEAPS.count;
      // Evenly all over the sky, as seeds are in a sunflower.
      const [angle, away] = [index * 2.39996, HEAPS.near + (HEAPS.far - HEAPS.near) * share ** 0.6];
      return {
        x: Math.cos(angle) * away,
        y: MathUtils.lerp(HEAPS.high, HEAPS.low, share ** 1.4) + random() * 6,
        z: Math.sin(angle) * away,
        size: HEAPS.least + random() * HEAPS.spread,
        turn: random() * Math.PI * 2,
        // From the west, over the river.
        after: MathUtils.clamp((Math.cos(angle) * away) / HEAPS.far / 2 + 0.5, 0, 1),
      };
    });
    this.#deck = new InstancedMesh(
      createHeap(random),
      new MeshBasicMaterial({ vertexColors: true, fog: false }),
      HEAPS.count,
    );
    const { geometry, ranges } = createBolts(random);
    this.#ranges = ranges;
    this.#bolt = new Mesh(
      geometry,
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    );
    this.object.name = 'thunder-head';
    this.#deck.name = 'storm-clouds';
    this.#bolt.name = 'lightning';
    this.object.add(this.#deck, this.#bolt);
    for (const each of [this.#deck, this.#bolt]) each.frustumCulled = false;
    this.show(FAIR);
  }

  show({ gloom, flash, bolt }: Weather): void {
    this.object.visible = gloom > 0;
    if (gloom <= 0) return;
    if (gloom !== this.#gloom) this.#heapUp(gloom);
    this.#deck.material.color.setScalar(1 + flash * 1.5);
    const isSeen = bolt !== null && flash > FAINT;
    this.#bolt.visible = isSeen;
    if (!isSeen) return;
    const [from, count] = this.#ranges[bolt.shape % this.#ranges.length] ?? [0, 0];
    this.#bolt.geometry.setDrawRange(from, count);
    this.#bolt.material.opacity = Math.min(flash * 1.7, 1);
    const { away, high } = BOLTS;
    this.#bolt.position.set(-Math.sin(bolt.bearing) * away, 0, -Math.cos(bolt.bearing) * away);
    this.#bolt.rotation.y = bolt.bearing;
    this.#bolt.scale.set(high * bolt.size * (bolt.shape % 2 ? 1 : -1), high, 1);
  }

  /** The clouds go on with the wind for as long as they are there. */
  pose(time: number): void {
    this.#deck.rotation.y = (time * DRIFT) / HEAPS.far / 4;
  }

  #heapUp(gloom: number): void {
    this.#gloom = gloom;
    const pose = this.#pose;
    this.#heaps.forEach(({ x, y, z, size, turn, after }, index) => {
      const up = MathUtils.smoothstep(gloom, after * RISES, after * RISES + 1 - RISES);
      pose.position.set(x, y + (1 - up) * 8, z);
      pose.rotation.y = turn;
      pose.scale.set(size * up * 1.25, size * up * 0.5, size * up);
      pose.updateMatrix();
      this.#deck.setMatrixAt(index, pose.matrix);
    });
    this.#deck.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.#deck.dispose();
  }
}

interface Heap {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly size: number;
  readonly turn: number;
  readonly after: number;
}

/** A heap of round puffs, the large ones in the middle, all flat and dark underneath. */
function createHeap(random: () => number): BufferGeometry {
  const [under, edge, color] = [new Color(UNDERSIDE), new Color(EDGE), new Color()];
  const puffs = Array.from({ length: PUFFS.count }, (_, index) => {
    const share = index / (PUFFS.count - 1);
    const radius = MathUtils.lerp(PUFFS.large, PUFFS.small, share) * (0.88 + random() * 0.24);
    const [angle, out] = [index * 2.39996 + random() * 0.5, (1 - PUFFS.small) * share ** 0.7];
    const puff = mergeVertices(new IcosahedronGeometry(radius, 3).deleteAttribute('uv'));
    puff.translate(Math.cos(angle) * out, (radius - 0.3) * 0.55, Math.sin(angle) * out);
    return puff;
  });
  const heap = mergeGeometries(puffs);
  const positions = heap.getAttribute('position');
  const normals = heap.getAttribute('normal');
  const colors: number[] = [];
  for (let i = 0; i < positions.count; i += 1) {
    const y = positions.getY(i);
    // What hangs down is pressed flat, as the bottom of a cloud is.
    if (y < 0) positions.setY(i, y * 0.28);
    const light = MathUtils.smoothstep(normals.getY(i) * 0.6 + y * 0.7, -0.35, 1.05);
    color.lerpColors(under, edge, light);
    colors.push(color.r, color.g, color.b);
  }
  heap.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return heap;
}

/** Forked lightning, some of it: each a crooked line down from 1 to 0, with a glow around it. */
function createBolts(random: () => number): {
  readonly geometry: BufferGeometry;
  readonly ranges: readonly (readonly [number, number])[];
} {
  const positions: number[] = [];
  const colors: number[] = [];
  const ranges: (readonly [number, number])[] = [];
  const glow = new Color('#A9BEFF');
  const ribbon = (
    line: readonly (readonly [number, number])[],
    wide: number,
    alpha: number,
  ): void => {
    const [r, g, b] = alpha < 1 ? [glow.r, glow.g, glow.b] : [1, 1, 1];
    line.slice(1).forEach(([x, y], index) => {
      const [fromX, fromY] = line[index] ?? [x, y];
      // Thinner towards the ground.
      const [one, two] = [index, index + 1].map((at) => wide * (1 - (0.65 * at) / line.length));
      const corner = (cx: number, cy: number): void => {
        positions.push(cx, cy, 0);
        // The glow has none of itself left at its rims.
        colors.push(r, g, b, alpha);
      };
      const [a, c] = [one ?? 0, two ?? 0];
      corner(fromX - a, fromY);
      corner(fromX + a, fromY);
      corner(x + c, y);
      corner(fromX - a, fromY);
      corner(x + c, y);
      corner(x - c, y);
    });
  };
  const crooked = (x: number, top: number, low: number, lean: number): [number, number][] => {
    const steps = Math.max(Math.round((top - low) * 16), 2);
    let at = x;
    return Array.from({ length: steps + 1 }, (_, step) => {
      const y = MathUtils.lerp(top, low, step / steps);
      const spot: [number, number] = [at, y];
      at += lean / steps + (random() - 0.5) * 0.075;
      return spot;
    });
  };
  for (let shape = 0; shape < BOLTS.shapes; shape += 1) {
    const from = positions.length / 3;
    const trunk = crooked(0, 1, 0, (random() - 0.5) * 0.36);
    const arms = Array.from({ length: 2 + Math.floor(random() * 3) }, () => {
      const [x, y] = trunk[2 + Math.floor(random() * (trunk.length * 0.6))] ?? [0, 0.6];
      const lean = (random() < 0.5 ? -1 : 1) * (0.16 + random() * 0.3);
      return crooked(x, y, Math.max(y - 0.16 - random() * 0.34, 0.06), lean);
    });
    ribbon(trunk, 0.026, 0.28);
    for (const arm of arms) ribbon(arm, 0.013, 0.24);
    ribbon(trunk, 0.0085, 1);
    for (const arm of arms) ribbon(arm, 0.0042, 1);
    ranges.push([from, positions.length / 3 - from]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 4));
  return { geometry, ranges };
}
