import {
  BackSide,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  RingGeometry,
} from 'three';
import { OUTFITS, type OutfitId } from '../../../data/outfits';
import { PALETTE } from '../../../data/palette';
import { BODY_ORDER, CONTOUR_ORDER, createContour, createToneRamp } from '../celShading';
import { createSandalGeometry } from '../Keepsakes/keepsakeModels';
import type { Sandal } from './Sandal';

/** What is seen of a sandal; a `Sandal` is one. */
export type SeenSandal = Readonly<
  Pick<Sandal, 'position' | 'previousPosition' | 'state' | 'yaw' | 'spin' | 'previousSpin'>
>;

interface SandalViewOptions {
  /** Whether golden rings show where to pick them up; not for somebody else's. */
  readonly rings?: boolean;
}

/** Larger than life, so that it can be followed through the air from the camera's distance. */
const SCALE = 0.8;
const CONTOUR_WIDTH = 0.014;
/** Just above lanes, paving and curbs. */
const RING_LIFT = 0.06;
const TAU = Math.PI * 2;

/**
 * Shows the sandals that are not on the player's feet: tumbling through the air, lying where
 * they came down with a golden ring around them, or across the muzzle of a dog. It only reads
 * the sandals.
 */
export class SandalView {
  readonly object = new Group();
  readonly #sandals: readonly SeenSandal[];
  readonly #ringed: boolean;
  readonly #tones = createToneRamp();
  readonly #material: MeshToonMaterial;
  readonly #bodies: InstancedMesh;
  readonly #contours: InstancedMesh;
  readonly #rings: InstancedMesh;
  readonly #pose = new Object3D();
  readonly #tint = new Color();
  #outfit: OutfitId | null = null;

  constructor(sandals: readonly SeenSandal[], { rings = true }: SandalViewOptions = {}) {
    this.#sandals = sandals;
    this.#ringed = rings;
    this.object.name = 'sandals';
    const geometry = createSandalGeometry();
    this.#material = new MeshToonMaterial({
      vertexColors: true,
      gradientMap: this.#tones,
      side: DoubleSide,
    });
    this.#bodies = new InstancedMesh(geometry, this.#material, sandals.length);
    this.#bodies.castShadow = true;
    this.#bodies.renderOrder = BODY_ORDER;
    this.#contours = new InstancedMesh(
      createContour(geometry, CONTOUR_WIDTH),
      new MeshBasicMaterial({ color: '#4A3327', side: BackSide, depthWrite: false }),
      sandals.length,
    );
    this.#contours.renderOrder = CONTOUR_ORDER;
    this.#rings = new InstancedMesh(
      new RingGeometry(0.4, 0.5, 24).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: PALETTE.gold }),
      sandals.length,
    );
    for (const mesh of [this.#bodies, this.#contours, this.#rings]) {
      // They may be anywhere on the map, so the bounds of all of them say nothing.
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.object.add(mesh);
    }
  }

  /** Poses them between the last two steps. `time` is simulation time in seconds. */
  update(alpha: number, time: number, outfit: OutfitId): void {
    if (outfit !== this.#outfit) {
      this.#outfit = outfit;
      const colors = OUTFITS.find(({ id }) => id === outfit)?.colors;
      if (colors) this.#material.color.set(this.#tint.set(colors.sandal));
    }
    const pose = this.#pose;
    let out = false;
    let lying = false;
    for (let index = 0; index < this.#sandals.length; index += 1) {
      const sandal = this.#sandals[index];
      if (!sandal) continue;
      const { state } = sandal;
      const shown = state !== 'worn';
      out ||= shown;
      lying ||= this.#ringed && state === 'lying';

      pose.position.lerpVectors(sandal.previousPosition, sandal.position, alpha);
      const ground = pose.position.y;
      // Lying, it rests on its sole; in a dog's mouth it hangs a little askew.
      const spin = MathUtils.lerp(sandal.previousSpin, sandal.spin, alpha) * TAU;
      const tumble = state === 'flying' ? spin : state === 'carried' ? 0.25 : 0;
      pose.position.y += state === 'lying' ? 0.03 : 0;
      pose.rotation.set(tumble, sandal.yaw, 0, 'YXZ');
      pose.scale.setScalar(shown ? SCALE : 0);
      pose.updateMatrix();
      this.#bodies.setMatrixAt(index, pose.matrix);
      this.#contours.setMatrixAt(index, pose.matrix);

      pose.position.y = ground + RING_LIFT;
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar(state === 'lying' ? 1 + Math.sin(time * 3 + index) * 0.07 : 0);
      pose.updateMatrix();
      this.#rings.setMatrixAt(index, pose.matrix);
    }
    this.#bodies.visible = out;
    this.#contours.visible = out;
    this.#rings.visible = lying;
    if (!out) return;
    this.#bodies.instanceMatrix.needsUpdate = true;
    this.#contours.instanceMatrix.needsUpdate = true;
    this.#rings.instanceMatrix.needsUpdate = true;
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp. */
  dispose(): void {
    this.#tones.dispose();
  }
}
