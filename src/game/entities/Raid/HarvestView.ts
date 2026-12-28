import {
  BackSide,
  Group,
  InstancedMesh,
  MathUtils,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  Vector3,
  type BufferGeometry,
  type DataTexture,
} from 'three';
import { PLAYER_COLORS } from '../../../data/playerColors';
import type { RipeSpot } from '../../pastimes/raid/RaidPlace';
import type { Vegetable } from '../../world/kit/gardenBed';
import { createContour } from '../celShading';
import { createBunch } from './bunches';

/** How thick the line round what is ripe is, in meters. */
const LINE = 0.016;
/** On its bed it is so much bigger than what is not ripe yet. */
const RIPE = 1.42;
/** Out of the earth and into the arms; and from there into the basket: so long, in seconds. */
const PULL = 0.32;
const DROP = 0.5;
/** What somebody has let go of lies on the ground for so long. */
const LIE = 1.6;
/** Something new has grown there: it swells up for so long. */
const GROW = 0.7;

type Phase = 'bed' | 'held' | 'dropping' | 'fallen' | 'gone';

/** What draws all of one vegetable, and how many of them have their place in it. */
interface Crop {
  readonly mesh: InstancedMesh;
  readonly line: InstancedMesh;
  next: number;
}

interface Item {
  readonly spot: RipeSpot;
  readonly mesh: InstancedMesh;
  readonly line: InstancedMesh;
  readonly index: number;
  phase: Phase;
  since: number;
  /** Where it was when that began, and where it is now. */
  readonly from: Vector3;
  readonly at: Vector3;
}

/**
 * Everything ripe in the garden, wherever it has got to: on its bed, in somebody's arms, on the
 * way into the basket, or on the ground where somebody was caught with it. Each thing is only once
 * there, as in the game.
 */
export class HarvestView {
  readonly object = new Group();
  readonly #items: readonly Item[];
  readonly #meshes: readonly InstancedMesh[];
  readonly #pose = new Object3D();
  readonly #basket: Vector3;
  #time = 0;

  constructor(ripe: readonly RipeSpot[], basket: Vector3, tones: DataTexture) {
    this.object.name = 'harvest';
    this.#basket = basket;
    const paint = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
    const ink = new MeshBasicMaterial({ color: PLAYER_COLORS.contour, side: BackSide });
    const crops = [...new Set(ripe.map(({ crop }) => crop))];
    const count = (crop: Vegetable): number => ripe.filter((spot) => spot.crop === crop).length;
    const made = new Map(
      crops.map((crop) => {
        const shape = createBunch(crop);
        const make = (geometry: BufferGeometry, of: typeof paint | typeof ink): InstancedMesh => {
          const mesh = new InstancedMesh(geometry, of, count(crop));
          // They are carried off: their bounds are not where they grew.
          mesh.frustumCulled = false;
          this.object.add(mesh);
          return mesh;
        };
        const mesh = make(shape, paint);
        mesh.castShadow = true;
        const line = make(createContour(shape, LINE), ink);
        const placed: Crop = { mesh, line, next: 0 };
        return [crop, placed] as const;
      }),
    );
    this.#meshes = [...made.values()].flatMap(({ mesh, line }) => [mesh, line]);
    this.#items = ripe.map((spot) => {
      const of = made.get(spot.crop);
      if (!of) throw new Error(`No shape for ${spot.crop}`);
      const at = new Vector3(spot.x, spot.y, spot.z);
      const index = of.next;
      of.next += 1;
      const { mesh, line } = of;
      return { ...{ spot, mesh, line, index }, phase: 'bed', since: GROW, from: at.clone(), at };
    });
  }

  /** Where a thing is just now. */
  whereIs(index: number): Readonly<Vector3> | null {
    return this.#items[index]?.at ?? null;
  }

  step(dt: number): void {
    this.#time += dt;
    for (const item of this.#items) item.since += dt;
  }

  /** On its bed; it grows there anew, unless it has been there all the time. */
  grow(index: number): void {
    const item = this.#items[index];
    if (!item || item.phase === 'bed') return;
    this.#enter(item, 'bed');
  }

  /** In somebody's arms, at `at`. */
  hold(index: number, at: Readonly<Vector3>, yaw: number): void {
    const item = this.#items[index];
    if (!item) return;
    if (item.phase !== 'held') this.#enter(item, 'held');
    const share = MathUtils.smoothstep(item.since, 0, PULL);
    item.at.lerpVectors(item.from, at, share);
    // Up out of the earth first, and then to them.
    item.at.y += Math.sin(share * Math.PI) * 0.18;
    this.#place(item, item.at, yaw + index * 0.9, 0.92, 0.34 * share);
  }

  /** Out of somebody's arms: into the basket, or down on the ground if they were `caught`. */
  release(index: number, caught: boolean): void {
    const item = this.#items[index];
    if (item?.phase === 'held') this.#enter(item, caught ? 'fallen' : 'dropping');
  }

  /** Shows everything that nobody holds. `floorAt` is the ground under a spot. */
  update(floorAt: (x: number, z: number) => number): void {
    for (const item of this.#items) {
      const { spot, since, from, at } = item;
      switch (item.phase) {
        case 'bed': {
          const grown = MathUtils.smoothstep(since, 0, GROW);
          const nod = 1 + Math.sin(this.#time * 2.4 + item.index * 1.7) * 0.025;
          at.set(spot.x, spot.y - 0.01, spot.z);
          this.#place(item, at, item.index * 2.1, grown * RIPE, 0, nod);
          break;
        }
        case 'dropping': {
          const share = Math.min(since / DROP, 1);
          at.lerpVectors(from, this.#basket, share);
          at.y += Math.sin(share * Math.PI) * 0.55;
          this.#place(item, at, share * 5, 1 - share * 0.2, share * 2.4);
          if (share >= 1) this.#enter(item, 'gone');
          break;
        }
        case 'fallen': {
          const fall = Math.min(since / 0.34, 1);
          at.copy(from);
          at.y = MathUtils.lerp(from.y, floorAt(from.x, from.z) + 0.08, fall * fall);
          const left = 1 - MathUtils.smoothstep(since, LIE - 0.4, LIE);
          this.#place(item, at, item.index, left, fall * 1.45);
          if (since > LIE) this.#enter(item, 'gone');
          break;
        }
        case 'gone':
          this.#place(item, at, 0, 0, 0);
          break;
        case 'held':
          break;
      }
    }
    for (const mesh of this.#meshes) mesh.instanceMatrix.needsUpdate = true;
  }

  setDetail(outline: boolean, shadow: boolean): void {
    for (const { mesh, line } of this.#items) {
      line.visible = outline;
      mesh.castShadow = shadow;
    }
  }

  #enter(item: Item, phase: Phase): void {
    item.phase = phase;
    item.since = 0;
    item.from.copy(item.at);
  }

  #place(
    { mesh, line, index }: Item,
    at: Readonly<Vector3>,
    yaw: number,
    size: number,
    tip: number,
    tall = 1,
  ): void {
    const pose = this.#pose;
    pose.position.copy(at);
    pose.rotation.set(tip, yaw, 0, 'YXZ');
    pose.scale.set(size, size * tall, size);
    pose.updateMatrix();
    mesh.setMatrixAt(index, pose.matrix);
    line.setMatrixAt(index, pose.matrix);
  }
}
