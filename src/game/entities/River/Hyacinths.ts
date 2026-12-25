import {
  CircleGeometry,
  Color,
  DoubleSide,
  Euler,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Camera,
} from 'three';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { Bounds } from '../../physics/CollisionWorld';
import type { Plough } from './Wakes';

/** Fixes where they drift. */
const SEED = 412;
const RAFTS = 17;
const CLUMPS = 5;
/** They come and go so far up and down the river from whoever looks, out in the haze. */
const REACH = 92;
const LEVEL = 0.045;
/** A boat pushes them aside from this close. */
const PUSH = 2.6;
const LEAVES = ['#5E9447', '#6FA84F', '#4F8642', '#7DB458'] as const;
const PETALS = ['#A78BD4', '#BBA3E0'] as const;

interface Clump {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly size: number;
  readonly phase: number;
}

/** Lục bình: a rosette of round leaves that floats, a spike or two of pale violet flowers in it. */
function createClump(random: () => number): BufferGeometry {
  const parts: ColoredPart[] = [];
  const turn = new Matrix4();
  const lay = new Euler();
  const leaves = 15;
  for (let index = 0; index < leaves; index += 1) {
    const angle = index * 2.4;
    const reach = 0.1 + Math.sqrt(index / leaves) * 0.42;
    const size = 0.13 + random() * 0.05;
    const leaf = new CircleGeometry(size, 7).scale(1, 1.15, 1);
    // The outer ones lie on the water, the inner ones stand up.
    const tilt = -Math.PI / 2 + 0.95 * (1 - index / leaves) + 0.12;
    leaf.applyMatrix4(turn.makeRotationFromEuler(lay.set(tilt, -angle + Math.PI / 2, 0, 'YXZ')));
    const { count } = leaf.getAttribute('normal');
    // Lit like the water they lie on, not like small mirrors.
    for (let corner = 0; corner < count; corner += 1)
      leaf.getAttribute('normal').setXYZ(corner, 0, 1, 0);
    parts.push({
      geometry: leaf,
      color: LEAVES[index % LEAVES.length] ?? LEAVES[0],
      x: Math.cos(angle) * reach,
      y: 0.03 + (1 - index / leaves) * 0.17,
      z: Math.sin(angle) * reach,
    });
  }
  for (const [x, z] of [
    [0.06, 0.05],
    [-0.19, -0.1],
  ] as const)
    for (let ring = 0; ring < 4; ring += 1)
      parts.push({
        geometry: new IcosahedronGeometry(0.062 - ring * 0.009, 0),
        color: PETALS[ring % 2] ?? PETALS[0],
        x: x + Math.cos(ring * 2.1) * 0.02,
        y: 0.27 + ring * 0.065,
        z: z + Math.sin(ring * 2.1) * 0.02,
      });
  return mergeColoredParts(parts);
}

/**
 * Rafts of water hyacinth that drift down with the current. They are strewn over the river round
 * whoever looks, so there are always some; boats push them aside as they come through.
 */
export class Hyacinths {
  readonly object: InstancedMesh;
  readonly #lane: Bounds;
  readonly #current: number;
  readonly #rafts: readonly {
    readonly x: number;
    readonly z: number;
    readonly pace: number;
    readonly clumps: readonly Clump[];
  }[];
  readonly #culler = new ViewCuller();
  readonly #matrix = new Matrix4();
  readonly #position = new Vector3();
  readonly #turn = new Quaternion();
  readonly #angles = new Euler(0, 0, 0, 'YXZ');
  readonly #size = new Vector3();

  /** `lane` is where they drift: clear of both banks and whatever stands there. */
  constructor(lane: Bounds, current: number) {
    const random = createRandom(SEED);
    this.#lane = lane;
    this.#current = current;
    this.#rafts = Array.from({ length: RAFTS }, (_, index) => ({
      x: MathUtils.lerp(lane.minX, lane.maxX, (((index * 0.618) % 1) + random() * 0.05) % 1),
      z: (index / RAFTS) * REACH * 2,
      pace: 0.85 + random() * 0.3,
      clumps: Array.from({ length: CLUMPS - (index % 3) }, (_unused, place): Clump => {
        const angle = place * 2.2 + random();
        const reach = place === 0 ? 0 : 0.55 + random() * 0.75;
        return {
          x: Math.cos(angle) * reach,
          z: Math.sin(angle) * reach * 1.4,
          yaw: random() * Math.PI * 2,
          size: 0.85 + random() * 0.6,
          phase: random() * 9,
        };
      }),
    }));
    this.object = new InstancedMesh(
      createClump(random),
      new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
      RAFTS * CLUMPS,
    );
    this.object.name = 'hyacinths';
    this.object.frustumCulled = false;
    const tint = new Color();
    for (let index = 0; index < RAFTS * CLUMPS; index += 1)
      this.object.setColorAt(index, tint.setScalar(0.86 + random() * 0.24));
  }

  /** Call after the camera has been placed. */
  update(ploughs: readonly Plough[], time: number, camera: Camera): void {
    const { minX, maxX } = this.#lane;
    const eye = camera.position;
    const off = Math.max(minX - eye.x, 0, eye.x - maxX);
    this.object.visible = off < REACH;
    if (!this.object.visible) return;
    this.#culler.set(camera);
    let shown = 0;
    for (const raft of this.#rafts) {
      const drifted = raft.z + time * this.#current * raft.pace;
      const z = eye.z + MathUtils.euclideanModulo(drifted - eye.z + REACH, REACH * 2) - REACH;
      const x = raft.x + Math.sin(time * 0.05 + raft.z) * 0.8;
      if (!this.#culler.sees(this.#position.set(x, 0.1, z), 2.6)) continue;
      for (const clump of raft.clumps) {
        this.#position.set(x + clump.x, LEVEL, z + clump.z);
        for (const plough of ploughs) this.#makeWay(plough);
        this.#position.y += Math.sin(time * 1.4 + clump.phase) * 0.012;
        this.#angles.set(
          Math.sin(time * 1.1 + clump.phase) * 0.04,
          clump.yaw + time * 0.02 * (clump.phase - 4.5) * 0.2,
          Math.cos(time * 0.9 + clump.phase) * 0.04,
        );
        this.#turn.setFromEuler(this.#angles);
        this.#matrix.compose(this.#position, this.#turn, this.#size.setScalar(clump.size));
        this.object.setMatrixAt(shown, this.#matrix);
        shown += 1;
      }
    }
    this.object.count = shown;
    this.object.instanceMatrix.needsUpdate = true;
  }

  /** Moves the clump in hand out of the way of a boat. */
  #makeWay(plough: Plough): void {
    const [dx, dz] = [this.#position.x - plough.x, this.#position.z - plough.z];
    const away = Math.hypot(dx, dz);
    if (away >= PUSH || away < 1e-3) return;
    const push = ((PUSH - away) / PUSH) ** 0.5 * PUSH * 0.75;
    this.#position.x += (dx / away) * push;
    this.#position.z += (dz / away) * push;
  }
}
