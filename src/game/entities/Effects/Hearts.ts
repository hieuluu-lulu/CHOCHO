import {
  ExtrudeGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  Shape,
  type Camera,
} from 'three';

const COUNT = 5;
/** How long a heart is seen, how far it rises, and how long after the one before it comes. */
const LIFE = 1.15;
const RISE = 0.42;
const APART = 0.17;
const SIZE = 0.052;
const PINK = '#E8576B';

/** A plump little heart, its middle at the origin. */
function createHeartGeometry(): ExtrudeGeometry {
  const shape = new Shape();
  shape.moveTo(0, -1);
  shape.bezierCurveTo(-1.5, 0.1, -1, 1.1, -0.42, 0.95);
  shape.bezierCurveTo(-0.15, 0.88, 0, 0.7, 0, 0.5);
  shape.bezierCurveTo(0, 0.7, 0.15, 0.88, 0.42, 0.95);
  shape.bezierCurveTo(1, 1.1, 1.5, 0.1, 0, -1);
  return new ExtrudeGeometry(shape, {
    depth: 0.3,
    bevelEnabled: false,
    curveSegments: 5,
  }).translate(0, 0, -0.15);
}

/** A few hearts that rise from somebody who is happy, one after the other. */
export class Hearts {
  readonly object = new InstancedMesh(
    createHeartGeometry(),
    new MeshBasicMaterial({ color: PINK }),
    COUNT,
  );
  readonly #pose = new Object3D();
  #age = Infinity;

  constructor() {
    this.object.name = 'hearts';
    // They are posed anew every frame, right beside whoever is happy.
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  start(): void {
    this.#age = 0;
  }

  /** Shows them so high over the origin of whatever they are put on, `seconds` later. */
  update(seconds: number, height: number, camera: Camera | null): void {
    this.#age += seconds;
    const last = LIFE + APART * (COUNT - 1);
    this.object.visible = this.#age < last;
    if (!this.object.visible) return;
    const pose = this.#pose;
    for (let index = 0; index < COUNT; index += 1) {
      const share = (this.#age - index * APART) / LIFE;
      const side = index % 2 === 0 ? 1 : -1;
      pose.position.set(
        side * (0.05 + 0.03 * index + Math.sin(share * 5) * 0.02),
        height + share * RISE,
        0,
      );
      if (camera) pose.quaternion.copy(camera.quaternion);
      // It swells up, stays, and shrinks away.
      const alive = share > 0 && share < 1;
      pose.scale.setScalar(alive ? SIZE * Math.min(share * 6, 1, (1 - share) * 4) : 0);
      pose.updateMatrix();
      this.object.setMatrixAt(index, pose.matrix);
    }
    this.object.instanceMatrix.needsUpdate = true;
  }
}
