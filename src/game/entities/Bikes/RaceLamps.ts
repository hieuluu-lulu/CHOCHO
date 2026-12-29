import {
  BufferGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  Object3D,
  Points,
} from 'three';
import { CandleLight } from '../Story/lanternModels';

/** As many as there are riders, gates in sight, and lanterns on the arch. */
const MOST = 40;
/** People light them while the evening grows dark, as everywhere in the village. */
const LIT = { from: 0.5, full: 1.05 } as const;
const GLOW = { size: 0.95, opacity: 0.95, pool: 0.75 } as const;
const COLOR = '#FFDC9A';
const LIFT = 0.045;
/** Below everything: whatever is not used just now. */
const NOWHERE = -500;

/** The lamps on the bicycles, at the gates and under the arch, and what they light up at night. */
export class RaceLamps {
  readonly object = new Group();
  readonly #light = new CandleLight(GLOW.size, COLOR);
  readonly #flames: Float32BufferAttribute;
  readonly #pools: InstancedMesh;
  readonly #pose = new Object3D();
  #used = 0;
  #lit = 0;

  constructor() {
    this.#light.air.fog = true;
    this.#light.pool.fog = true;
    this.#flames = new Float32BufferAttribute(new Float32Array(MOST * 3), 3);
    this.#flames.setUsage(DynamicDrawUsage);
    const air = new Points(
      new BufferGeometry().setAttribute('position', this.#flames),
      this.#light.air,
    );
    this.#pools = new InstancedMesh(CandleLight.disc(1), this.#light.pool, MOST);
    this.object.name = 'race-lamps';
    air.frustumCulled = false;
    this.#pools.frustumCulled = false;
    this.object.add(air, this.#pools);
    this.object.visible = false;
  }

  /** Whether they burn at all; from here on whoever has one says where. */
  begin(dusk: number): boolean {
    this.#used = 0;
    this.#lit = MathUtils.smoothstep(dusk, LIT.from, LIT.full);
    this.object.visible = this.#lit > 0.01;
    return this.object.visible;
  }

  /** A lamp at a spot, and a pool of light so far ahead of it on the ground, longer than wide. */
  put(x: number, y: number, z: number, yaw: number, ahead: number, ground: number, size: number) {
    if (this.#used >= MOST) return;
    const index = this.#used;
    this.#used += 1;
    this.#flames.setXYZ(index, x, y, z);
    const pose = this.#pose;
    pose.position.set(x - Math.sin(yaw) * ahead, ground + LIFT, z - Math.cos(yaw) * ahead);
    pose.rotation.set(0, yaw, 0);
    pose.scale.set(size, 1, size + ahead * 0.55);
    pose.updateMatrix();
    this.#pools.setMatrixAt(index, pose.matrix);
  }

  end(): void {
    for (let index = this.#used; index < MOST; index += 1)
      this.#flames.setXYZ(index, 0, NOWHERE, 0);
    this.#flames.needsUpdate = true;
    this.#pools.count = this.#used;
    this.#pools.instanceMatrix.needsUpdate = true;
    this.#light.air.opacity = this.#lit * GLOW.opacity;
    this.#light.pool.opacity = this.#lit * GLOW.pool;
  }

  dispose(): void {
    this.#light.dispose();
  }
}
