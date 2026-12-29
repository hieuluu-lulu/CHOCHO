import {
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  RingGeometry,
  Shape,
  ShapeGeometry,
  Vector2,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { asHint } from '../../rendering/hints';
import type { EncounterSystem } from '../../systems/EncounterSystem';

const POLE = 2.3;
/** How far beside the spot where a run is started its post stands. */
const ASIDE = 0.55;

/**
 * Where the runs are started: at each a bamboo pole with two pennants beside a golden ring on
 * the ground. The rings are gone while no run can be started. Three draw calls at most, for all
 * of them.
 */
export class RunPosts {
  readonly object = new Group();
  readonly #encounters: EncounterSystem;
  readonly #rings: InstancedMesh;
  readonly #matrix = new Matrix4();

  constructor(encounters: EncounterSystem) {
    this.#encounters = encounters;
    this.object.name = 'run-posts';
    const { runs } = encounters;
    const posts = new InstancedMesh(
      createPost(),
      new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
      runs.length,
    );
    posts.name = 'run-post-poles';
    posts.castShadow = true;
    this.#rings = new InstancedMesh(
      new RingGeometry(0.55, 0.72, 32).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: PALETTE.gold }),
      runs.length,
    );
    this.#rings.name = 'run-post-rings';
    // They lie far apart, and the bounds would be of where they were first put.
    posts.frustumCulled = false;
    this.#rings.frustumCulled = false;
    runs.forEach(({ start }, index) => {
      this.#matrix.makeTranslation(start.x + ASIDE, 0, start.z);
      posts.setMatrixAt(index, this.#matrix);
    });
    this.object.visible = runs.length > 0;
    this.object.add(posts, asHint(this.#rings));
  }

  /** Poses the rings for a point in simulation time, in seconds. */
  update(time: number): void {
    const { runs, canStartRun } = this.#encounters;
    this.#rings.visible = canStartRun;
    if (!this.#rings.visible) return;
    const pulse = 1 + Math.sin(time * 3) * 0.08;
    for (let index = 0; index < runs.length; index += 1) {
      const run = runs[index];
      if (!run) continue;
      this.#matrix.makeScale(pulse, 1, pulse);
      this.#matrix.setPosition(run.start.x, 0.05, run.start.z);
      this.#rings.setMatrixAt(index, this.#matrix);
    }
    this.#rings.instanceMatrix.needsUpdate = true;
  }
}

/** A bamboo pole with a red pennant above a yellow one. */
function createPost() {
  const pennant = (length: number, height: number): ShapeGeometry =>
    new ShapeGeometry(
      new Shape([new Vector2(0, height / 2), new Vector2(length, 0), new Vector2(0, -height / 2)]),
    );
  return mergeColoredParts([
    {
      geometry: new CylinderGeometry(0.028, 0.04, POLE, 7),
      color: PALETTE.bamboo,
      y: POLE / 2,
    },
    ...[0.7, 1.4].map((y) => ({
      geometry: new CylinderGeometry(0.044, 0.044, 0.035, 7),
      color: PALETTE.bambooOld,
      y,
    })),
    { geometry: pennant(0.62, 0.4), color: PALETTE.plasticRed, x: 0.02, y: POLE - 0.24 },
    { geometry: pennant(0.46, 0.3), color: PALETTE.gold, x: 0.02, y: POLE - 0.66 },
  ]);
}
