import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  Points,
  type Vector3,
} from 'three';
import type { LanternKind } from '../../../data/fair';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { CandleLight } from '../Story/lanternModels';
import { createGlowing, lanternShape, STICK_TIP, stickParts, TURNED } from './LanternShapes';

/** The light round each of them in the air, and the one on the ground at their feet. */
const HALO = 1.7;
const POOL = 2;
/** Whoever is not there has theirs under the ground. */
const NOWHERE = -500;
const GONE = new Matrix4().makeScale(0, 0, 0);
/** In the right hand it points out to the right, as far as to the left from the left one. */
const MIRRORED = 2 * Math.atan2(STICK_TIP.x, -STICK_TIP.z);
/** How far one swings with a step, and by itself. */
const SWAY = { step: 0.16, idle: 0.07, side: 0.06 } as const;

interface Carried {
  readonly mesh: InstancedMesh;
  /** Its place among those of its kind. */
  readonly slot: number;
  readonly drop: number;
}

/** What somebody does who carries one: where their fist is, and how they go. */
export interface Bearer {
  readonly fist: Readonly<Vector3>;
  /** Where they stand, and which way they face. */
  readonly feet: Readonly<Vector3>;
  readonly facing: number;
  /** In which hand they have it: the left one for -1. */
  readonly side: -1 | 1;
  /** How far their legs have swung, how fast they go, and the clock by which they breathe. */
  readonly stride: number;
  readonly pace: number;
  readonly clock: number;
}

/**
 * The lanterns of many people at once, each on its stick: one draw for every kind, one for the
 * sticks, and one each for the light in the air and on the ground.
 */
export class CarriedLanterns {
  readonly object = new Group();
  readonly #carried: readonly (Carried | null)[];
  readonly #sticks: InstancedMesh;
  readonly #pools: InstancedMesh;
  readonly #halos: Points;
  readonly #spots: Float32BufferAttribute;
  readonly #light = new CandleLight(HALO);
  readonly #glowing = createGlowing();
  readonly #paper = new MeshBasicMaterial({ vertexColors: true });
  readonly #wood = new MeshLambertMaterial({ vertexColors: true });
  readonly #at = new Object3D();

  /** Who has which; null for whoever has none. */
  constructor(kinds: readonly (LanternKind | null)[]) {
    const meshes = new Map<LanternKind, InstancedMesh>();
    for (const kind of new Set(kinds)) {
      if (!kind) continue;
      const many = kinds.filter((one) => one === kind).length;
      const material = kind === 'round' ? this.#paper : this.#glowing;
      const mesh = new InstancedMesh(lanternShape(kind).shape, material, many);
      mesh.name = `carried-${kind}`;
      meshes.set(kind, mesh);
    }
    this.#carried = kinds.map((kind, index) => {
      const mesh = kind && meshes.get(kind);
      if (!mesh) return null;
      const slot = kinds.slice(0, index).filter((one) => one === kind).length;
      return { mesh, slot, drop: lanternShape(kind).drop };
    });
    const { length } = kinds;
    this.#sticks = new InstancedMesh(mergeColoredParts(stickParts()), this.#wood, length);
    this.#pools = new InstancedMesh(CandleLight.disc(POOL), this.#light.pool, length);
    this.#spots = new Float32BufferAttribute(new Float32Array(length * 3), 3);
    this.#halos = new Points(
      new BufferGeometry().setAttribute('position', this.#spots),
      this.#light.air,
    );
    this.#at.rotation.order = 'YXZ';
    this.object.name = 'carried-lanterns';
    // They go wherever those go who carry them: who is seen of them has been looked at already.
    for (const one of [...meshes.values(), this.#sticks, this.#pools, this.#halos]) {
      one.frustumCulled = false;
      this.object.add(one);
    }
    kinds.forEach((_, index) => {
      this.hide(index);
    });
  }

  /** Whoever is not to be seen has no lantern either. */
  hide(index: number): void {
    const carried = this.#carried[index];
    carried?.mesh.setMatrixAt(carried.slot, GONE);
    this.#sticks.setMatrixAt(index, GONE);
    this.#pools.setMatrixAt(index, GONE);
    this.#spots.setXYZ(index, 0, NOWHERE, 0);
  }

  put(index: number, { fist, feet, facing, side, stride, pace, clock }: Bearer): void {
    const carried = this.#carried[index];
    if (!carried) return;
    const at = this.#at;
    // The stick is the same for both hands, only the other way round.
    at.position.copy(fist);
    at.rotation.set(0, side > 0 ? facing + MIRRORED : facing, 0);
    at.scale.set(1, 1, 1);
    at.updateMatrix();
    this.#sticks.setMatrixAt(index, at.matrix);

    const { y, z } = STICK_TIP;
    const x = side * -STICK_TIP.x;
    const [sin, cos] = [Math.sin(facing), Math.cos(facing)];
    at.position.set(fist.x + x * cos + z * sin, fist.y + y, fist.z + z * cos - x * sin);
    const swings = Math.sin(stride) * SWAY.step * Math.min(pace, 1);
    at.rotation.set(
      swings + Math.sin(clock * 1.7) * SWAY.idle,
      facing - side * TURNED + Math.sin(clock * 1.1) * 0.1,
      Math.sin(clock * 1.3) * SWAY.side,
    );
    at.updateMatrix();
    carried.mesh.setMatrixAt(carried.slot, at.matrix);
    // The candle swings along below it, close enough to straight down.
    this.#spots.setXYZ(index, at.position.x, at.position.y - carried.drop, at.position.z);

    at.position.set(feet.x, feet.y + 0.06, feet.z);
    at.rotation.set(0, 0, 0);
    at.scale.setScalar(1 + Math.sin(clock * 9) * 0.02 + Math.sin(clock * 5.3) * 0.025);
    at.updateMatrix();
    this.#pools.setMatrixAt(index, at.matrix);
  }

  /** All of them have been put where they are. */
  finish(): void {
    for (const carried of this.#carried)
      if (carried) carried.mesh.instanceMatrix.needsUpdate = true;
    this.#sticks.instanceMatrix.needsUpdate = true;
    this.#pools.instanceMatrix.needsUpdate = true;
    this.#spots.needsUpdate = true;
  }

  dispose(): void {
    for (const carried of this.#carried) {
      carried?.mesh.geometry.dispose();
      carried?.mesh.dispose();
    }
    for (const mesh of [this.#sticks, this.#pools]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.#halos.geometry.dispose();
    this.#glowing.matcap?.dispose();
    for (const one of [this.#glowing, this.#paper, this.#wood, this.#light]) one.dispose();
  }
}
