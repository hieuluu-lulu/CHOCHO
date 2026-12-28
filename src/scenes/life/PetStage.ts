import {
  Group,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
} from 'three';
import { PETTING_CONFIG } from '../../data/petting';
import type { TableSight } from '../../game/camera/TableSight';
import type { Cat } from '../../game/entities/Fauna/Cat';
import type { Hen } from '../../game/entities/Fauna/Hen';
import { CatPetting } from '../../game/pastimes/CatPetting';
import { HenFeeding } from '../../game/pastimes/HenFeeding';
import type { OnPastime } from '../../game/pastimes/Pastime';
import type { Point3 } from '../../game/physics/CollisionWorld';
import { createRandom } from '../../utils/createRandom';
import type { LifePart } from './LifePart';

/** Fixes how grain falls. */
const GRAIN_SEED = 19;
const CONFIG = PETTING_CONFIG.hens;
/** From a hand at the hip, over a low arc. */
const HAND = { up: 0.85, arc: 0.35 } as const;
/** Stroking a cat is seen from the side: from behind, whoever does it would hide it. */
const BESIDE = { turn: 1.15, pitch: 0.34, lift: -0.62 } as const;

export interface PetStageSources {
  readonly cats: readonly Cat[];
  readonly hens: readonly Hen[];
  readonly player: Point3;
  readonly floorAt: (x: number, z: number) => number;
  readonly emit: OnPastime;
}

/** Vuốt mèo and cho gà ăn, in a scene: the cats and hens are drawn with all others, and the grain here. */
export class PetStage implements LifePart {
  readonly object = new Group();
  readonly pastimes: readonly [CatPetting, HenFeeding];
  readonly #sources: PetStageSources;
  readonly #grains: InstancedMesh;
  readonly #pose = new Object3D();
  /** Per grain: how far from the middle it comes to lie, and which way, and when it is eaten. */
  readonly #lies: readonly { readonly x: number; readonly z: number; readonly until: number }[];
  readonly #from = { x: 0, y: 0, z: 0 };
  #strewn = false;
  /** From where the cat is seen, and which one that is. */
  #sight: TableSight | null = null;
  #cat: Cat | null = null;

  constructor(sources: PetStageSources) {
    this.#sources = sources;
    const { cats, hens, emit } = sources;
    this.pastimes = [new CatPetting(cats, emit), new HenFeeding(hens, emit)];
    const random = createRandom(GRAIN_SEED);
    this.#lies = Array.from({ length: CONFIG.grains }, () => {
      const [angle, out] = [random() * Math.PI * 2, Math.sqrt(random()) * CONFIG.spread];
      const until = CONFIG.lasts * (0.35 + random() * 0.6);
      return { x: Math.cos(angle) * out, z: Math.sin(angle) * out, until };
    });
    this.#grains = new InstancedMesh(
      new SphereGeometry(0.017, 5, 4).scale(1, 0.7, 1.5),
      new MeshLambertMaterial({ color: '#F0C044' }),
      CONFIG.grains,
    );
    this.#grains.name = 'grain';
    this.#grains.frustumCulled = false;
    this.#grains.visible = false;
    this.object.name = 'petting';
    this.object.add(this.#grains);
  }

  /** From where the camera looks while a cat is stroked; the same object as long as it is. */
  get sight(): TableSight | null {
    return this.#sight;
  }

  /** Whoever is petted or fed is moved with all the others. */
  step(): void {
    const { cat } = this.pastimes[0];
    if (cat === this.#cat) return;
    this.#cat = cat;
    if (!cat) {
      this.#sight = null;
      return;
    }
    const { x, y, z } = cat.body;
    const { player } = this.#sources;
    const yaw = Math.atan2(player.x - x, player.z - z) + BESIDE.turn;
    const middle = new Vector3((x + player.x) / 2, y, (z + player.z) / 2);
    this.#sight = { ...BESIDE, middle, yaw };
  }

  update(): void {
    const feeding = this.pastimes[1];
    const { grain, since } = feeding;
    this.#grains.visible = grain !== null;
    if (!grain) {
      this.#strewn = false;
      return;
    }
    const { player, floorAt } = this.#sources;
    if (!this.#strewn) {
      this.#strewn = true;
      [this.#from.x, this.#from.y, this.#from.z] = [player.x, player.y + HAND.up, player.z];
    }
    const from = this.#from;
    const pose = this.#pose;
    this.#lies.forEach(({ x, z, until }, index) => {
      const [toX, toZ] = [grain.x + x, grain.z + z];
      const at = Math.min(Math.max((since - (index % 5) * 0.03) / CONFIG.flies, 0), 1);
      const floor = floorAt(toX, toZ) + 0.02;
      pose.position.set(
        from.x + (toX - from.x) * at,
        from.y + (floor - from.y) * at * at + HAND.arc * 4 * at * (1 - at),
        from.z + (toZ - from.z) * at,
      );
      pose.rotation.y = index * 1.9;
      pose.scale.setScalar(since < until ? 1 : 0);
      pose.updateMatrix();
      this.#grains.setMatrixAt(index, pose.matrix);
    });
    this.#grains.instanceMatrix.needsUpdate = true;
  }

  cull(): void {
    // It lies at the player's feet.
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['hens.fed'] = this.pastimes[1].grain !== null;
  }

  reset(): void {
    this.#strewn = false;
    this.#sight = this.#cat = null;
  }

  dispose(): void {
    this.#grains.dispose();
  }
}
