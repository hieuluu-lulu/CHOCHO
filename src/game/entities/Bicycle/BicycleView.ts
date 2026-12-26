import {
  BackSide,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  RingGeometry,
  type Camera,
  type Vector3,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { BODY_ORDER, CONTOUR_ORDER, createContour, createToneRamp } from '../celShading';
import {
  createCrankGeometry,
  createForkGeometry,
  createFrameGeometry,
  createRingingGeometry,
  createStandGeometry,
  createWheelGeometry,
} from './bicycleModel';
import { BICYCLE_SHAPE as SHAPE } from './bicycleShape';

const CONTOUR_WIDTH = 0.009;
/** Parked, it rests on its stand, tilted to its left. */
const PARKED_LEAN = 0.1;
/** How long the arcs of a ring of the bell are seen. */
const RINGING_TIME = 0.4;
/** From further away than this its outline, cranks and stand are not seen. */
const DETAIL_DISTANCE = 24;

/** What there is to see of a bicycle; a `Bicycle` has it, and so does what is told of a friend's. */
export interface BicycleMotion {
  readonly previousPosition: Vector3;
  readonly position: Vector3;
  readonly ridden: boolean;
  /** Not there for anybody to take, e.g. in a boat. */
  readonly loaded: boolean;
  readonly lean: number;
  readonly pitch: number;
  readonly steering: number;
  readonly crank: number;
  facingAt(alpha: number): number;
  rolledAt(alpha: number): number;
}

/**
 * Shows a bicycle: frame, a fork that turns with the handlebar, wheels that roll and cranks that
 * go round. A golden ring lies under it while it waits for somebody. It only reads the bicycle.
 */
export class BicycleView {
  readonly object = new Group();
  /** The bottom of the basket before the handlebar, with which it turns: a puppy can sit there. */
  readonly basket = new Object3D();
  readonly #bicycle: BicycleMotion;
  readonly #tones = createToneRamp();
  readonly #fork: Mesh;
  /** Both wheels in one draw call: the rear one first. */
  readonly #wheels: InstancedMesh;
  readonly #wheel = new Object3D();
  readonly #crank: Mesh;
  readonly #ringing: Mesh;
  readonly #stand: Mesh;
  readonly #marker: Mesh;
  /** What is too small to be made out from across a field. */
  readonly #details: Object3D[] = [];

  constructor(bicycle: BicycleMotion) {
    this.#bicycle = bicycle;
    this.object.name = 'bicycle';
    const material = new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones });
    const contour = new MeshBasicMaterial({
      color: '#4A3327',
      side: BackSide,
      depthWrite: false,
    });
    const piece = (name: string, geometry: Mesh['geometry'], outlined: boolean): Mesh => {
      const mesh = new Mesh(geometry, material);
      mesh.name = `bicycle-${name}`;
      mesh.castShadow = outlined;
      mesh.renderOrder = BODY_ORDER;
      if (outlined) {
        const outline = new Mesh(createContour(geometry, CONTOUR_WIDTH), contour);
        outline.renderOrder = CONTOUR_ORDER;
        mesh.add(outline);
        this.#details.push(outline);
      }
      return mesh;
    };

    const wheel = createWheelGeometry();
    const frame = piece('frame', createFrameGeometry(), true);
    this.#fork = piece('fork', createForkGeometry(), true);
    this.#fork.position.z = SHAPE.steeringZ;
    // The frame's shadow says enough of the fork's.
    this.#fork.castShadow = false;
    this.#wheels = new InstancedMesh(wheel, material, 2);
    this.#wheels.name = 'bicycle-wheels';
    this.#wheels.castShadow = true;
    this.#wheels.renderOrder = BODY_ORDER;
    // Posed anew every frame, and never far from the frame it is drawn with.
    this.#wheels.frustumCulled = false;
    this.#crank = piece('crank', createCrankGeometry(), false);
    this.#crank.position.set(0, SHAPE.crank.y, SHAPE.crank.z);

    this.#ringing = new Mesh(
      createRingingGeometry(),
      new MeshBasicMaterial({ vertexColors: true }),
    );
    this.#ringing.position.set(0.085, 0.69, -0.215 - SHAPE.steeringZ);
    this.#ringing.visible = false;
    const { basket } = SHAPE;
    this.basket.position.set(0, basket.y, basket.z - SHAPE.steeringZ);
    this.#fork.add(this.#ringing, this.basket);

    this.#marker = new Mesh(
      new RingGeometry(0.72, 0.86, 32).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: PALETTE.gold }),
    );
    this.#marker.position.y = 0.05;
    // Folded away, as far as anyone can see, while somebody rides.
    this.#stand = piece('stand', createStandGeometry(), false);
    this.#details.push(this.#crank);
    this.object.add(frame, this.#fork, this.#wheels, this.#crank, this.#stand, this.#marker);
  }

  /**
   * Poses it between the last two steps. `time` is simulation time in seconds and `sinceBell` the
   * seconds since the bell was rung.
   */
  update(alpha: number, time: number, sinceBell: number): void {
    const bicycle = this.#bicycle;
    const { object } = this;
    object.position.lerpVectors(bicycle.previousPosition, bicycle.position, alpha);
    const parked = !bicycle.ridden;
    const lean = parked ? PARKED_LEAN : bicycle.lean;
    object.rotation.set(bicycle.pitch, bicycle.facingAt(alpha), lean, 'YXZ');
    // Parked, the front wheel is turned aside, as a bicycle on its stand always is.
    this.#fork.rotation.y = parked ? 0.45 : bicycle.steering * SHAPE.steeringLock;

    const roll = -bicycle.rolledAt(alpha) / SHAPE.wheelRadius;
    const wheel = this.#wheel;
    wheel.position.set(0, SHAPE.wheelRadius, SHAPE.rearHubZ);
    wheel.rotation.set(roll, 0, 0);
    wheel.updateMatrix();
    this.#wheels.setMatrixAt(0, wheel.matrix);
    // The front wheel turns with the fork, around the steering axis.
    const steer = this.#fork.rotation.y;
    const reach = SHAPE.frontHubZ - SHAPE.steeringZ;
    wheel.position.set(
      Math.sin(steer) * reach,
      SHAPE.wheelRadius,
      SHAPE.steeringZ + Math.cos(steer) * reach,
    );
    wheel.rotation.set(roll, steer, 0, 'YXZ');
    wheel.updateMatrix();
    this.#wheels.setMatrixAt(1, wheel.matrix);
    this.#wheels.instanceMatrix.needsUpdate = true;
    // Not interpolated: the rider's feet are posed once per step, and must stay on the pedals.
    this.#crank.rotation.x = -bicycle.crank;

    const ringing = MathUtils.clamp(sinceBell / RINGING_TIME, 0, 1);
    this.#ringing.visible = ringing < 1;
    this.#ringing.scale.setScalar(0.5 + ringing * 1.1);
    this.#ringing.rotation.y = Math.sin(time * 40) * 0.25;

    this.#stand.visible = parked;
    this.#marker.visible = parked && !bicycle.loaded;
    this.#marker.scale.setScalar(1 + Math.sin(time * 3) * 0.06);
    // Flat on the ground, whichever way the bicycle leans.
    this.#marker.rotation.z = -PARKED_LEAN;
  }

  /** Leaves out what cannot be made out from where the camera is. Call after `update`. */
  cull(camera: Camera): void {
    const near = this.object.position.distanceTo(camera.position) < DETAIL_DISTANCE;
    for (const detail of this.#details) detail.visible = near;
    if (!near) this.#stand.visible = false;
  }

  /** Releases what `disposeObject3D` cannot reach: the shading ramp. */
  dispose(): void {
    this.#tones.dispose();
  }
}
