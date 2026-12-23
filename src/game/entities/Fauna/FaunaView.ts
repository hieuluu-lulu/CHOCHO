import {
  Color,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Euler,
  Vector3,
  type Camera,
} from 'three';
import type { AnimalKind } from '../../../data/animals';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { FaunaSystem } from '../../systems/FaunaSystem';
import { wrapAngle, type AnimalBody } from './AnimalBody';
import { ANIMAL_PARTS, COATS, type AnimalPart, type PartRole } from './faunaModels';

const KINDS: readonly AnimalKind[] = ['buffalo', 'chicken', 'duck', 'egret'];
/** Farther off than this, an animal of each kind is too small to be seen. */
const DRAW_DISTANCE: Readonly<Record<AnimalKind, number>> = {
  buffalo: 100,
  chicken: 48,
  duck: 55,
  egret: 85,
};
/** Beats of the wings in radians per second, and how far they swing. */
const WINGS: Readonly<Record<AnimalKind, readonly [rate: number, swing: number]>> = {
  buffalo: [0, 0],
  chicken: [44, 1],
  duck: [36, 0.8],
  egret: [11, 0.75],
};
/** How far the head goes, held up and down at the ground, as a pitch in radians. */
const BOW: Readonly<Record<AnimalKind, readonly [up: number, down: number]>> = {
  buffalo: [0.32, -0.95],
  chicken: [0, -1.9],
  duck: [0, -1.7],
  egret: [0, -1.5],
};
const LEG_SWING = 0.45;
/** Diagonal legs step together: when each of four, or of two, is in front. */
const LEG_PHASE = [0, Math.PI, 0, Math.PI] as const;

interface PartMesh {
  readonly part: AnimalPart;
  readonly mesh: InstancedMesh;
}

/**
 * Shows the animals: every part of a kind is one instanced mesh, so that a yard full of hens costs
 * four draw calls. What the camera cannot see is left out. It only reads the simulation.
 */
export class FaunaView {
  readonly object = new Group();
  readonly #fauna: FaunaSystem;
  readonly #material = new MeshLambertMaterial({ vertexColors: true });
  readonly #parts = new Map<AnimalKind, readonly PartMesh[]>();
  readonly #coats = new Map<AnimalKind, readonly Color[]>();
  readonly #culler = new ViewCuller();
  // Reused for every part of every animal.
  readonly #root = new Matrix4();
  readonly #joint = new Matrix4();
  readonly #position = new Vector3();
  readonly #size = new Vector3();
  readonly #turn = new Quaternion();
  readonly #angles = new Euler(0, 0, 0, 'YXZ');

  constructor(fauna: FaunaSystem) {
    this.#fauna = fauna;
    this.object.name = 'fauna';
    for (const kind of KINDS) {
      const count = fauna.of(kind).length;
      if (count === 0) continue;
      const parts = ANIMAL_PARTS[kind]().map((part) => {
        const mesh = new InstancedMesh(part.geometry, this.#material, count * part.joints.length);
        mesh.name = `${kind}-${part.role}`;
        // Its bounds say nothing once the animals move: they are culled one by one instead.
        mesh.frustumCulled = false;
        mesh.castShadow = part.role !== 'wing';
        mesh.count = 0;
        this.object.add(mesh);
        return { part, mesh };
      });
      this.#parts.set(kind, parts);
      this.#coats.set(
        kind,
        COATS[kind].map((tint) => new Color(tint)),
      );
    }
  }

  /** Poses whatever the camera can see, `alpha` of the way between the last two steps. */
  update(alpha: number, time: number, camera: Camera): void {
    this.#culler.set(camera);
    for (const [kind, parts] of this.#parts) {
      for (const { mesh } of parts) mesh.count = 0;
      this.#fauna.of(kind).forEach((body, index) => {
        const x = MathUtils.lerp(body.previousX, body.x, alpha);
        const y = MathUtils.lerp(body.previousY, body.y, alpha);
        const z = MathUtils.lerp(body.previousZ, body.z, alpha);
        this.#position.set(x, y, z);
        const away = this.#position.distanceTo(camera.position);
        if (away > DRAW_DISTANCE[kind] || !this.#culler.sees(this.#position, 3)) return;
        const yaw = body.previousYaw + wrapAngle(body.yaw - body.previousYaw) * alpha;
        this.#angles.set(0, yaw, 0);
        this.#turn.setFromEuler(this.#angles);
        this.#size.setScalar(body.scale);
        this.#root.compose(this.#position, this.#turn, this.#size);
        const coats = this.#coats.get(kind) ?? [];
        const coat = coats[body.coat % Math.max(coats.length, 1)];
        for (const { part, mesh } of parts) {
          part.joints.forEach((joint, number) => {
            // A swimming duck keeps its feet to itself.
            if (part.role === 'leg' && body.afloat) return;
            this.#pose(kind, part.role, number, body, time + index * 1.37);
            this.#position.set(...joint);
            this.#turn.setFromEuler(this.#angles);
            this.#size.setScalar(1);
            this.#joint.compose(this.#position, this.#turn, this.#size);
            this.#joint.premultiply(this.#root);
            mesh.setMatrixAt(mesh.count, this.#joint);
            if (coat) mesh.setColorAt(mesh.count, coat);
            mesh.count += 1;
          });
        }
      });
      for (const { mesh } of parts) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  dispose(): void {
    for (const parts of this.#parts.values()) for (const { mesh } of parts) mesh.dispose();
    this.#material.dispose();
  }

  /** Sets the angles of one part at its joint. */
  #pose(kind: AnimalKind, role: PartRole, number: number, body: AnimalBody, time: number): void {
    const angles = this.#angles;
    switch (role) {
      case 'body':
        // A walking duck or hen rocks from side to side.
        angles.set(0, 0, kind === 'buffalo' ? 0 : Math.sin(body.stride) * 0.08 * body.pace);
        return;
      case 'head': {
        const [up, down] = BOW[kind];
        angles.set(MathUtils.lerp(up, down, body.bow), body.look * (1 - body.bow * 0.6), 0);
        // A grazing buffalo moves its jaw; a walking hen nods.
        if (kind === 'buffalo') angles.x += Math.sin(time * 4) * 0.025 * body.bow;
        else if (!body.afloat) angles.x += Math.sin(body.stride * 2) * 0.12 * body.pace;
        return;
      }
      case 'tail':
        angles.set(0.1, 0, Math.sin(time * 1.9) * 0.45);
        return;
      case 'leg': {
        // In the air an egret trails its legs behind it.
        const trail = kind === 'egret' ? body.wings * body.pace * -1.45 : 0;
        const swing = Math.sin(body.stride + (LEG_PHASE[number] ?? 0)) * LEG_SWING * body.pace;
        angles.set(kind === 'egret' ? trail : swing, 0, 0);
        return;
      }
      case 'wing': {
        const left = number === 0;
        const [rate, swing] = WINGS[kind];
        const spread = body.wings;
        const beat = Math.sin(time * rate) * swing * spread;
        // Folded, a wing lies back along the body; spread, it reaches out to its side.
        const folded = -Math.PI / 2;
        const yaw = left
          ? MathUtils.lerp(Math.PI * 1.5, Math.PI, spread)
          : MathUtils.lerp(folded, 0, spread);
        angles.set(0, yaw, beat - 0.25 * (1 - spread));
      }
    }
  }
}
