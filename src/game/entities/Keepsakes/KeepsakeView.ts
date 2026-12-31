import {
  BackSide,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  RingGeometry,
  type Camera,
} from 'three';
import type { KeepsakeId } from '../../../data/collectibles';
import { PALETTE } from '../../../data/palette';
import { QUALITY_PRESETS } from '../../../data/settings';
import { AT_ONCE, type Works } from '../../../utils/Works';
import type { KeepsakePlacement } from '../../systems/ExplorationSystem';
import { BODY_ORDER, CONTOUR_ORDER, createContour, createToneRamp } from '../celShading';
import { createKeepsakeGeometry } from './keepsakeModels';

const FLOAT_HEIGHT = 0.62;
const SCALE = 1.25;
const SPIN = 1.3;
const CONTOUR_WIDTH = 0.012;
/** How long a keepsake takes to leap up and vanish when it is picked up. */
const PICKUP_TIME = 0.45;
const PICKUP_LEAP = 1.1;
/** Beyond this distance nobody makes them out. */
const DRAW_DISTANCE = 42;
/** Just above lanes, paving and curbs. */
const RING_LIFT = 0.06;

interface Item {
  readonly placement: KeepsakePlacement;
  readonly mesh: Mesh;
  readonly contour: Mesh;
  /** Simulation time at which it was seen to be gone; null while it lies there. */
  takenAt: number | null;
}

/**
 * Shows the keepsakes that are still to be found: each floats and turns over a golden ring. It
 * only asks which ones the player has; one that was just taken leaps up and is gone.
 */
export class KeepsakeView {
  readonly object = new Group();
  readonly #isTaken: (id: KeepsakeId) => boolean;
  readonly #items: Item[] = [];
  readonly #tones = createToneRamp();
  readonly #rings: InstancedMesh;
  readonly #matrix = new Matrix4();
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;

  constructor(
    placements: readonly KeepsakePlacement[],
    isTaken: (id: KeepsakeId) => boolean,
    works: Works = AT_ONCE,
  ) {
    this.object.name = 'keepsakes';
    this.#isTaken = isTaken;
    const material = new MeshToonMaterial({
      vertexColors: true,
      gradientMap: this.#tones,
      side: DoubleSide,
    });
    const contourMaterial = new MeshBasicMaterial({
      color: '#4A3327',
      side: BackSide,
      depthWrite: false,
    });
    works.soon(() => {
      for (const placement of placements) {
        const geometry = createKeepsakeGeometry(placement.id);
        const mesh = new Mesh(geometry, material);
        mesh.name = `keepsake-${placement.id}`;
        mesh.renderOrder = BODY_ORDER;
        const contour = new Mesh(createContour(geometry, CONTOUR_WIDTH), contourMaterial);
        contour.renderOrder = CONTOUR_ORDER;
        mesh.add(contour);
        const taken = isTaken(placement.id);
        mesh.visible = !taken;
        this.object.add(mesh);
        // Taken long ago, as far as the leap is concerned.
        this.#items.push({ placement, mesh, contour, takenAt: taken ? -Infinity : null });
      }
    });
    this.#rings = new InstancedMesh(
      new RingGeometry(0.34, 0.46, 28).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: PALETTE.gold }),
      placements.length,
    );
    // They are spread over the whole map, so the bounds of all of them say nothing.
    this.#rings.frustumCulled = false;
    this.object.add(this.#rings);
  }

  /** Poses everything for a point in simulation time, in seconds. */
  update(time: number): void {
    const pulse = 1 + Math.sin(time * 3) * 0.07;
    for (let index = 0; index < this.#items.length; index += 1) {
      const item = this.#items[index];
      if (!item) continue;
      const { placement, mesh } = item;
      const taken = this.#isTaken(placement.id);
      if (!taken) item.takenAt = null;
      else item.takenAt ??= time;

      const leap =
        item.takenAt === null ? 0 : MathUtils.clamp((time - item.takenAt) / PICKUP_TIME, 0, 1);
      mesh.visible = leap < 1;
      const ground = placement.y ?? 0;
      const size = taken ? 0 : pulse;
      this.#matrix.makeScale(size, 1, size);
      this.#matrix.setPosition(placement.x, ground + RING_LIFT, placement.z);
      this.#rings.setMatrixAt(index, this.#matrix);
      if (!mesh.visible) continue;
      const bob = Math.sin(time * 2.2 + index) * 0.06;
      mesh.position.set(placement.x, ground + FLOAT_HEIGHT + bob + leap * PICKUP_LEAP, placement.z);
      mesh.rotation.y = time * SPIN + index + leap * 9;
      // Swells for a moment, then shrinks away.
      mesh.scale.setScalar(SCALE * (leap < 0.3 ? 1 + leap : 1.3 * (1 - (leap - 0.3) / 0.7)));
    }
    this.#rings.instanceMatrix.needsUpdate = true;
  }

  /** Keepsakes are drawn with their outline up to this far from the camera. */
  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  /** Leaves out what is too far off to be made out. Call after `update`. */
  cull(camera: Camera): void {
    for (const { mesh, contour } of this.#items) {
      if (!mesh.visible) continue;
      const away = mesh.position.distanceTo(camera.position);
      mesh.visible = away < DRAW_DISTANCE;
      // Something that small has lost its outline long before a person has.
      contour.visible = away < this.#outlineDistance * 0.5;
    }
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp. */
  dispose(): void {
    this.#tones.dispose();
  }
}
