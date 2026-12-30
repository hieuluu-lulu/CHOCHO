import {
  BackSide,
  Color,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshToonMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Camera,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ViewCuller } from '../../rendering/ViewCuller';
import { BODY_ORDER, CONTOUR_ORDER, createContour, createToneRamp } from '../celShading';
import {
  createCrankGeometry,
  createForkGeometry,
  createFrameGeometry,
  createStandGeometry,
  createWheelGeometry,
  paintedCorners,
} from './bicycleModel';
import { BICYCLE_SHAPE as SHAPE } from './bicycleShape';
import type { BicycleStand } from './BicycleStand';
import {
  CONTOUR_COLOR,
  CONTOUR_WIDTH,
  DETAIL_DISTANCE,
  PARKED_LEAN,
  PARKED_TURN,
} from './BicycleView';

/** All of a bicycle is within this distance of a point so high over the ground. */
const BOUNDS = { radius: 0.85, up: 0.35 } as const;
/** From farther away than this none is made out, however far the world is drawn. */
const REACH = 130;
const NO_INDEX = -1;

/**
 * The bicycles that stand about in the village, each in its own colour: the same bicycle that is
 * ridden, in one piece, so that nothing changes about it when somebody gets on. All of them are
 * drawn at once, and only those that are in the picture; one that somebody has taken is not there.
 */
export class ParkedBicycles {
  readonly object = new Group();
  readonly #poses: readonly { readonly middle: Vector3; readonly matrix: Matrix4 }[];
  readonly #colors: readonly Color[];
  readonly #here: boolean[];
  readonly #tones = createToneRamp();
  readonly #bodies: InstancedMesh;
  readonly #outlines: InstancedMesh;
  readonly #paints: InstancedBufferAttribute;
  readonly #culler = new ViewCuller();
  /** Which of them were drawn last, and how many of these with an outline; the rest is unused. */
  readonly #drawn: Int16Array;
  readonly #next: Int16Array;
  #outlined = 0;
  #reach = REACH;

  constructor(stands: readonly BicycleStand[]) {
    const upright = new Vector3(1, 1, 1);
    this.#poses = stands.map(({ x, y, z, yaw }) => ({
      middle: new Vector3(x, y + BOUNDS.up, z),
      matrix: new Matrix4().compose(
        new Vector3(x, y, z),
        new Quaternion().setFromEuler(new Euler(0, yaw, PARKED_LEAN, 'YXZ')),
        upright,
      ),
    }));
    this.#colors = stands.map(({ color }) => new Color(color));
    this.#here = stands.map(() => true);
    this.#drawn = new Int16Array(stands.length).fill(NO_INDEX);
    this.#next = new Int16Array(stands.length).fill(NO_INDEX);
    this.object.name = 'parked-bicycles';

    const geometry = createParkedGeometry();
    this.#paints = new InstancedBufferAttribute(new Float32Array(stands.length * 3), 3);
    geometry.setAttribute('paint', this.#paints);
    const material = new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec3 paint;\nattribute float painted;',
        )
        .replace(
          '#include <color_vertex>',
          '#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, paint, painted);',
        );
    };
    material.customProgramCacheKey = () => 'parked-bicycle';
    this.#bodies = new InstancedMesh(geometry, material, stands.length);
    this.#bodies.castShadow = true;
    this.#bodies.renderOrder = BODY_ORDER;
    this.#outlines = new InstancedMesh(
      createContour(geometry, CONTOUR_WIDTH),
      new MeshBasicMaterial({ color: CONTOUR_COLOR, side: BackSide, depthWrite: false }),
      stands.length,
    );
    this.#outlines.renderOrder = CONTOUR_ORDER;
    for (const mesh of [this.#bodies, this.#outlines]) {
      mesh.name = 'parked-bicycles';
      mesh.count = 0;
      mesh.visible = false;
      // Those out of sight are left out one by one.
      mesh.frustumCulled = false;
      this.object.add(mesh);
    }
  }

  /** Whether the one with this number is on its stand. */
  show(index: number, here: boolean): void {
    this.#here[index] = here;
  }

  isHere(index: number): boolean {
    return this.#here[index] === true;
  }

  /** How far the world is drawn. */
  setReach(distance: number): void {
    this.#reach = Math.min(distance, REACH);
  }

  /** Leaves out what the camera cannot see. Call after it has been placed. */
  cull(camera: Camera): void {
    this.#culler.set(camera);
    const next = this.#next.fill(NO_INDEX);
    // The near ones come first: only they have an outline.
    const near = this.#find(camera, 0, DETAIL_DISTANCE, 0);
    const count = this.#find(camera, DETAIL_DISTANCE, this.#reach, near);
    if (near === this.#outlined && this.#isDrawn(next)) return;
    this.#outlined = near;
    this.#drawn.set(next);
    for (let at = 0; at < count; at += 1) {
      const index = next[at] ?? 0;
      const [pose, color] = [this.#poses[index], this.#colors[index]];
      if (!pose || !color) continue;
      this.#bodies.setMatrixAt(at, pose.matrix);
      this.#outlines.setMatrixAt(at, pose.matrix);
      this.#paints.setXYZ(at, color.r, color.g, color.b);
    }
    for (const [mesh, amount] of [
      [this.#bodies, count],
      [this.#outlines, near],
    ] as const) {
      mesh.count = amount;
      mesh.visible = amount > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.#paints.needsUpdate = true;
  }

  /** Notes those in the picture that are so far away, after the first `count`. Returns how many. */
  #find(camera: Camera, from: number, to: number, count: number): number {
    for (let index = 0; index < this.#poses.length; index += 1) {
      const middle = this.#poses[index]?.middle;
      if (!middle || !this.isHere(index)) continue;
      const distance = middle.distanceTo(camera.position);
      if (distance < from || distance >= to) continue;
      if (!this.#culler.sees(middle, BOUNDS.radius)) continue;
      this.#next[count] = index;
      count += 1;
    }
    return count;
  }

  #isDrawn(next: Int16Array): boolean {
    for (let at = 0; at < next.length; at += 1) if (next[at] !== this.#drawn[at]) return false;
    return true;
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp. */
  dispose(): void {
    this.#tones.dispose();
  }
}

/** A bicycle on its stand in one piece, as `BicycleView` poses it; `painted` says what to paint. */
export function createParkedGeometry(): BufferGeometry {
  const steer = new Matrix4().makeRotationY(PARKED_TURN).setPosition(0, 0, SHAPE.steeringZ);
  const front = createWheelGeometry()
    .translate(0, SHAPE.wheelRadius, SHAPE.frontHubZ - SHAPE.steeringZ)
    .applyMatrix4(steer);
  const pieces = [
    createFrameGeometry(),
    createForkGeometry().applyMatrix4(steer),
    front,
    createWheelGeometry().translate(0, SHAPE.wheelRadius, SHAPE.rearHubZ),
    createCrankGeometry().translate(0, SHAPE.crank.y, SHAPE.crank.z),
    createStandGeometry(),
  ];
  for (const piece of pieces) {
    piece.deleteAttribute('uv');
    piece.setAttribute('painted', paintedCorners(piece));
  }
  return mergeGeometries(pieces);
}
