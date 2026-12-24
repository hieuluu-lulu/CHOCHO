import {
  Color,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Quaternion,
  Euler,
  Vector3,
  type Camera,
} from 'three';
import type { AnimalKind } from '../../../data/animals';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { FaunaSystem } from '../../systems/FaunaSystem';
import { wrapAngle, type AnimalBody } from './AnimalBody';
import type { AnimalPart, PartRole } from './animalShapes';
import { ANIMAL_PARTS, COATS } from './faunaModels';
import { createPeltMaterial } from './peltMaterial';

const KINDS: readonly AnimalKind[] = ['buffalo', 'chicken', 'duck', 'egret'];
/** Up to here the birds cast shadows. */
const SHADOW_DISTANCE = 28;
/** Farther off than this, an animal of each kind is too small to be seen. */
const DRAW_DISTANCE: Readonly<Record<AnimalKind, number>> = {
  buffalo: 100,
  chicken: 48,
  duck: 55,
  egret: 95,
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
/** How far a knee bends while its foot is off the ground: forelegs back, hind legs forward. */
const KNEE_BEND = 0.75;
/** Wings opened less than this are drawn folded. */
const FOLDED = 0.25;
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
  readonly #material = createPeltMaterial();
  readonly #parts = new Map<AnimalKind, readonly PartMesh[]>();
  readonly #coats = new Map<AnimalKind, readonly Color[]>();
  readonly #culler = new ViewCuller();
  // Reused for every part of every animal.
  readonly #root = new Matrix4();
  readonly #joint = new Matrix4();
  readonly #knee = new Matrix4();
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
      let nearest = Infinity;
      this.#fauna.of(kind).forEach((body, index) => {
        const x = MathUtils.lerp(body.previousX, body.x, alpha);
        const y = MathUtils.lerp(body.previousY, body.y, alpha);
        const z = MathUtils.lerp(body.previousZ, body.z, alpha);
        this.#position.set(x, y, z);
        const away = this.#position.distanceTo(camera.position);
        if (away > DRAW_DISTANCE[kind] || !this.#culler.sees(this.#position, 3)) return;
        nearest = Math.min(nearest, away);
        const yaw = body.previousYaw + wrapAngle(body.yaw - body.previousYaw) * alpha;
        this.#angles.set(0, yaw, body.bank);
        this.#turn.setFromEuler(this.#angles);
        this.#size.setScalar(body.scale);
        this.#root.compose(this.#position, this.#turn, this.#size);
        const coats = this.#coats.get(kind) ?? [];
        const coat = coats[body.coat % Math.max(coats.length, 1)];
        for (const { part, mesh } of parts) {
          if (part.only !== undefined && part.only !== body.coat) continue;
          // Wings are either folded at the sides or out.
          if (part.role === 'fold' && body.wings > FOLDED) continue;
          if (part.role === 'wing' && body.wings <= FOLDED) continue;
          part.joints.forEach((joint, number) => {
            // A swimming duck keeps its feet to itself.
            if (part.role === 'leg' && body.afloat) return;
            this.#pose(kind, part.role, number, body, time + index * 1.37);
            this.#position.set(...joint);
            this.#turn.setFromEuler(this.#angles);
            this.#size.setScalar(1);
            this.#joint.compose(this.#position, this.#turn, this.#size);
            if (part.knee) {
              this.#position.set(...part.knee);
              this.#angles.set(bendOf(kind, number, body), 0, 0);
              this.#turn.setFromEuler(this.#angles);
              this.#knee.compose(this.#position, this.#turn, this.#size);
              this.#joint.multiply(this.#knee);
            }
            this.#joint.premultiply(this.#root);
            mesh.setMatrixAt(mesh.count, this.#joint);
            if (coat) mesh.setColorAt(mesh.count, coat);
            mesh.count += 1;
          });
        }
      });
      for (const { part, mesh } of parts) {
        // The shadow of a bird is that of its body, and too small to be seen from far off: nobody
        // makes out its legs in it.
        mesh.castShadow =
          kind === 'buffalo' ||
          (nearest < SHADOW_DISTANCE && (part.role === 'body' || part.role === 'head'));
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
      case 'fold':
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
      case 'leg':
      case 'shin': {
        // In the air an egret trails its legs behind it.
        const trail = kind === 'egret' ? body.wings * body.pace * -1.45 : 0;
        const swing = Math.sin(body.stride + (LEG_PHASE[number] ?? 0)) * LEG_SWING * body.pace;
        angles.set(trail + swing * (1 - body.wings), 0, 0);
        return;
      }
      case 'wing': {
        const [rate, swing] = WINGS[kind];
        const spread = body.wings;
        // Gliding, the wings are held still and a little up.
        const beat = MathUtils.lerp(Math.sin(time * rate) * swing, 0.14, body.glide) * spread;
        // Opening, it comes out from along the body to its side; the left one is turned over.
        const back = (-Math.PI / 2) * (1 - spread);
        if (number === 0) angles.set(0, -back, Math.PI - beat);
        else angles.set(0, back, beat);
      }
    }
  }
}

/** How far the lower part of a leg is bent against the upper one, as a pitch in radians. */
function bendOf(kind: AnimalKind, number: number, body: AnimalBody): number {
  // Bent while the leg swings forward, straight while it carries the animal.
  const lifted = Math.max(Math.cos(body.stride + (LEG_PHASE[number] ?? 0)), 0) * body.pace;
  if (kind === 'egret') return -lifted * (1 - body.wings) * KNEE_BEND * 1.4;
  return lifted * KNEE_BEND * (number < 2 ? -1 : 0.7);
}
