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
  type DataTexture,
} from 'three';
import {
  createCrankGeometry,
  createForkGeometry,
  createFrameGeometry,
  createStandGeometry,
  createWheelGeometry,
  paintedCorners,
} from '../Bicycle/bicycleModel';
import { BICYCLE_SHAPE as SHAPE } from '../Bicycle/bicycleShape';
import { BODY_ORDER, CONTOUR_ORDER, createContour } from '../celShading';

const CONTOUR = { width: 0.009, color: '#4A3327' } as const;
/** On its stand a bicycle is tilted to its left, with the front wheel turned aside. */
const PARKED = { lean: 0.1, turn: 0.45 } as const;

/** Where a bicycle is, and what turns on it. */
export interface BicyclePose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  lean: number;
  /** How far the handlebar is turned, in radians, and the pedals. */
  steer: number;
  crank: number;
  /** Meters rolled. */
  rolled: number;
  parked: boolean;
  /** Whoever is taller rides a larger one. */
  scale: number;
}

/**
 * The bicycles of those who race, each in the colour of its owner, drawn a part at a time: all the
 * frames at once, all the forks, wheels, cranks and stands. The same bicycle as the player's.
 */
export class RaceBicycles {
  readonly object = new Group();
  readonly #frames: InstancedMesh;
  readonly #forks: InstancedMesh;
  readonly #wheels: InstancedMesh;
  readonly #cranks: InstancedMesh;
  readonly #stands: InstancedMesh;
  readonly #outlines: readonly [frames: InstancedMesh, forks: InstancedMesh];
  readonly #all: readonly InstancedMesh[];
  readonly #body = new Matrix4();
  readonly #part = new Matrix4();
  readonly #turn = new Matrix4();
  readonly #euler = new Euler(0, 0, 0, 'YXZ');
  readonly #quaternion = new Quaternion();
  readonly #spot = new Vector3();
  readonly #size = new Vector3();
  readonly #nothing = new Matrix4().makeScale(0, 0, 0);

  constructor(paints: readonly string[], tones: DataTexture) {
    const count = paints.length;
    const paint = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    const color = new Color();
    paints.forEach((value, index) => {
      color.set(value);
      paint.setXYZ(index, color.r, color.g, color.b);
    });
    const plain = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
    const painted = createPaint(tones);
    const contour = new MeshBasicMaterial({
      ...{ color: CONTOUR.color, side: BackSide, depthWrite: false },
    });
    const pieces = (
      name: string,
      geometry: BufferGeometry,
      material: MeshToonMaterial | MeshBasicMaterial,
      amount = count,
    ): InstancedMesh => {
      const mesh = new InstancedMesh(geometry, material, amount);
      mesh.name = `race-${name}`;
      mesh.renderOrder = material === contour ? CONTOUR_ORDER : BODY_ORDER;
      // They are wherever their riders are.
      mesh.frustumCulled = false;
      this.object.add(mesh);
      return mesh;
    };
    const paintable = (geometry: BufferGeometry): BufferGeometry =>
      geometry.setAttribute('painted', paintedCorners(geometry)).setAttribute('paint', paint);
    const frame = paintable(createFrameGeometry());
    const fork = paintable(createForkGeometry());
    this.#frames = pieces('frames', frame, painted);
    this.#forks = pieces('forks', fork, painted);
    this.#wheels = pieces('wheels', createWheelGeometry(), plain, count * 2);
    this.#cranks = pieces('cranks', createCrankGeometry(), plain);
    this.#stands = pieces('stands', createStandGeometry(), plain);
    this.#outlines = [
      pieces('frame-lines', createContour(frame, CONTOUR.width), contour),
      pieces('fork-lines', createContour(fork, CONTOUR.width), contour),
    ];
    this.#all = [
      ...[this.#frames, this.#forks, this.#wheels, this.#cranks, this.#stands],
      ...this.#outlines,
    ];
    this.object.name = 'race-bicycles';
    for (let index = 0; index < count; index += 1) this.hide(index);
  }

  place(index: number, pose: Readonly<BicyclePose>): void {
    const { x, y, z, yaw, pitch, lean, steer, crank, rolled, parked, scale } = pose;
    this.#euler.set(pitch, yaw, parked ? PARKED.lean : lean, 'YXZ');
    this.#body.compose(
      this.#spot.set(x, y, z),
      this.#quaternion.setFromEuler(this.#euler),
      this.#size.setScalar(scale),
    );
    this.#frames.setMatrixAt(index, this.#body);
    this.#outlines[0].setMatrixAt(index, this.#body);
    this.#stands.setMatrixAt(index, parked ? this.#body : this.#nothing);

    const turned = parked ? PARKED.turn : steer;
    this.#turn.makeRotationY(turned).setPosition(0, 0, SHAPE.steeringZ);
    this.#part.multiplyMatrices(this.#body, this.#turn);
    this.#forks.setMatrixAt(index, this.#part);
    this.#outlines[1].setMatrixAt(index, this.#part);

    const roll = -rolled / (SHAPE.wheelRadius * scale);
    const reach = SHAPE.frontHubZ - SHAPE.steeringZ;
    this.#roll(index * 2, SHAPE.rearHubZ, 0, roll, 0);
    this.#roll(
      index * 2 + 1,
      SHAPE.steeringZ + Math.cos(turned) * reach,
      Math.sin(turned) * reach,
      roll,
      turned,
    );

    this.#turn.makeRotationX(-crank).setPosition(0, SHAPE.crank.y, SHAPE.crank.z);
    this.#part.multiplyMatrices(this.#body, this.#turn);
    this.#cranks.setMatrixAt(index, this.#part);
  }

  hide(index: number): void {
    for (const mesh of this.#all) {
      if (mesh === this.#wheels) {
        mesh.setMatrixAt(index * 2, this.#nothing);
        mesh.setMatrixAt(index * 2 + 1, this.#nothing);
      } else mesh.setMatrixAt(index, this.#nothing);
    }
  }

  /** Draws them as placed last; from afar without outlines, or shadows. */
  show(visible: boolean, near: boolean, shadow: boolean): void {
    this.object.visible = visible;
    if (!visible) return;
    for (const mesh of this.#all) mesh.instanceMatrix.needsUpdate = true;
    for (const mesh of [...this.#outlines, this.#cranks, this.#stands]) mesh.visible = near;
    this.#frames.castShadow = shadow;
    this.#wheels.castShadow = shadow;
  }

  #roll(at: number, z: number, x: number, roll: number, turned: number): void {
    this.#euler.set(roll, turned, 0, 'YXZ');
    this.#turn.makeRotationFromEuler(this.#euler).setPosition(x, SHAPE.wheelRadius, z);
    this.#part.multiplyMatrices(this.#body, this.#turn);
    this.#wheels.setMatrixAt(at, this.#part);
  }
}

/** What is painted on a bicycle takes the colour of whoever owns it; steel and rubber stay. */
function createPaint(tones: DataTexture): MeshToonMaterial {
  const material = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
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
  material.customProgramCacheKey = () => 'race-bicycle';
  return material;
}
