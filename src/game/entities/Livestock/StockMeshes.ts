import {
  BackSide,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  MeshBasicMaterial,
  Vector3,
  type Material,
} from 'three';
import type { ViewCuller } from '../../rendering/ViewCuller';
import { BODY_ORDER, CONTOUR_ORDER, createContour } from '../celShading';
import { wrapAngle } from '../Fauna/AnimalBody';
import { STOCK_MODELS, type StockModel, type StockPart } from './stockParts';
import type { StockBody, StockShape } from './StockBody';
import { isShown } from './stockPose';
import { StockPoser } from './StockPoser';

/** Eight yards with five of a kind, and two pigs with theirs. */
const MOST = 40;
/** Up to here they cast shadows. */
const SHADOWS = 28;
const LINE = '#43302A';
const NO_TINT = new Color('#FFFFFF');

interface PartMesh {
  readonly part: StockPart;
  readonly mesh: InstancedMesh;
  /** The dark line round it; it goes where the part goes. */
  readonly line: InstancedMesh | null;
  readonly state: InstancedBufferAttribute;
}

/** Everybody of one shape: an instanced mesh for each of its parts, and one for the line round it. */
export class StockMeshes {
  readonly object = new Group();
  /** Up to how far away they have a line round them. */
  outline = Infinity;
  readonly #shape: StockShape;
  readonly #model: StockModel;
  readonly #parts: readonly PartMesh[];
  readonly #coats: readonly Color[];
  readonly #ink = new MeshBasicMaterial({
    color: LINE,
    side: BackSide,
    // Not writing depth lets the body cover every line that would run across a joint.
    depthWrite: false,
  });
  #culler: ViewCuller | null = null;
  #eye = new Vector3();
  #nearest = Infinity;
  readonly #poser = new StockPoser();
  readonly #position = new Vector3();

  constructor(shape: StockShape, material: Material) {
    this.#shape = shape;
    this.#model = STOCK_MODELS[shape];
    this.#coats = this.#model.coats.map((tint) => new Color(tint));
    this.object.name = `stock-${shape}`;
    this.#parts = this.#model.parts().map((part): PartMesh => {
      const many = MOST * part.joints.length;
      const state = new InstancedBufferAttribute(new Float32Array(many * 3), 3);
      state.setUsage(DynamicDrawUsage);
      part.geometry.setAttribute('state', state);
      const mesh = this.#piece(new InstancedMesh(part.geometry, material, many), part.role);
      mesh.renderOrder = BODY_ORDER;
      if (part.role === 'lid') return { part, mesh, line: null, state };
      const contour = createContour(part.geometry, this.#model.line);
      const line = this.#piece(new InstancedMesh(contour, this.#ink, many), `${part.role}-line`);
      line.renderOrder = CONTOUR_ORDER;
      line.instanceMatrix = mesh.instanceMatrix;
      return { part, mesh, line, state };
    });
  }

  /** From here on whoever is added is drawn. */
  begin(eye: Vector3, culler: ViewCuller): void {
    this.#eye = eye;
    this.#culler = culler;
    this.#nearest = Infinity;
    for (const { mesh } of this.#parts) mesh.count = 0;
  }

  /** One of them, `alpha` between its last two steps, at a time of its own. */
  add(body: StockBody, alpha: number, time: number): void {
    const { girth, seen } = this.#model;
    const at = this.#position;
    at.x = MathUtils.lerp(body.previousX, body.x, alpha);
    at.y = MathUtils.lerp(body.previousY, body.y, alpha);
    at.z = MathUtils.lerp(body.previousZ, body.z, alpha);
    const away = at.distanceTo(this.#eye);
    if (away > seen || this.#culler?.sees(at, girth) === false) return;
    this.#nearest = Math.min(this.#nearest, away);
    const yaw = body.previousYaw + wrapAngle(body.yaw - body.previousYaw) * alpha;
    this.#poser.trunk(body, at, yaw, time);
    const coat = this.#coats[body.coat % this.#coats.length] ?? NO_TINT;
    for (const { part, mesh, state } of this.#parts) {
      if (part.only !== undefined && part.only !== body.coat) continue;
      if (!isShown(part.role, body, time)) continue;
      for (let number = 0; number < part.joints.length; number += 1) {
        if (mesh.count >= mesh.instanceMatrix.count) continue;
        mesh.setMatrixAt(mesh.count, this.#poser.part(part, number, body, time));
        mesh.setColorAt(mesh.count, coat);
        state.setXYZ(mesh.count, body.mud, body.foam, body.coat % 2);
        mesh.count += 1;
      }
    }
  }

  /** Everybody has been added: off to the graphics card with them. */
  end(): void {
    const near = this.#nearest < this.outline;
    const shaded = this.#nearest < SHADOWS;
    for (const { part, mesh, line, state } of this.#parts) {
      mesh.visible = mesh.count > 0;
      // Nobody makes out a leg or an ear in a shadow that small.
      mesh.castShadow = shaded && (part.role === 'body' || part.role === 'head');
      if (line) {
        line.visible = near && mesh.count > 0;
        line.count = mesh.count;
      }
      if (mesh.count === 0) continue;
      mesh.instanceMatrix.needsUpdate = true;
      state.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const { mesh, line } of this.#parts) {
      for (const each of [mesh, line]) {
        each?.geometry.dispose();
        each?.dispose();
      }
    }
    this.#ink.dispose();
    this.object.removeFromParent();
  }

  #piece(mesh: InstancedMesh, name: string): InstancedMesh {
    mesh.name = `${this.#shape}-${name}`;
    // Its bounds say nothing once they move: they are culled one by one instead.
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.add(mesh);
    return mesh;
  }
}
