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
import { AT_ONCE, type Works } from '../../../utils/Works';
import type { FaunaSystem } from '../../systems/FaunaSystem';
import { wrapAngle, type AnimalBody } from './AnimalBody';
import type { AnimalPart, PartRole } from './animalShapes';
import { ANIMAL_PARTS, COATS } from './faunaModels';
import { createPeltMaterial } from './peltMaterial';

const KINDS: readonly AnimalKind[] = ['buffalo', 'cow', 'chicken', 'duck', 'egret', 'cat'];
/** Up to here the birds cast shadows. */
const SHADOW_DISTANCE = 28;
/** Farther off than this, an animal of each kind is too small to be seen. */
const DRAW_DISTANCE: Readonly<Record<AnimalKind, number>> = {
  buffalo: 100,
  cow: 100,
  cat: 45,
  chicken: 48,
  duck: 55,
  egret: 95,
};
/** Beats of the wings in radians per second, and how far they swing. */
const WINGS: Readonly<Record<AnimalKind, readonly [rate: number, swing: number]>> = {
  buffalo: [0, 0],
  cow: [0, 0],
  cat: [0, 0],
  chicken: [44, 1],
  duck: [36, 0.8],
  egret: [11, 0.75],
};
/** How far the head goes, held up and down at the ground, as a pitch in radians. */
const BOW: Readonly<Record<AnimalKind, readonly [up: number, down: number]>> = {
  buffalo: [0.32, -0.95],
  cow: [0.3, -1.08],
  cat: [0, -0.62],
  chicken: [0, -1.9],
  duck: [0, -1.7],
  egret: [0, -1.5],
};
const LEG_SWING = 0.45;
/**
 * How a cat sits and lies: how far its body is raised in front, lowered and moved ahead; and what
 * its forelegs, its hind legs and their lower parts do for it, as pitches in radians. The tail is
 * laid down on the ground, by its roll, and round the flank.
 */
const REST = {
  sit: { pitch: 0.8, drop: 0.016, ahead: 0.1, fore: -0.8, hind: [1.2, -1.1], tail: [-0.8, 1.5] },
  lie: { drop: 0.107, fore: [0.78, 0.78], hind: [1.35, -0.25], tail: [0, 2] },
  /** How far the tail comes round. */
  curl: -0.95,
  /** Asleep, its head goes down on its paws, a little aslant. */
  nod: { drop: 0.05, lift: 0.42, roll: 0.2 },
  /** With its head down so far it sleeps. */
  shut: 0.75,
} as const;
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
  readonly #fauna: Pick<FaunaSystem, 'of'>;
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

  constructor(fauna: Pick<FaunaSystem, 'of'>, works: Works = AT_ONCE) {
    this.#fauna = fauna;
    this.object.name = 'fauna';
    for (const kind of KINDS) {
      const count = fauna.of(kind).length;
      if (count === 0) continue;
      works.soon(() => {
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
      });
    }
  }

  /** Poses whatever the camera can see, `alpha` of the way between the last two steps. */
  update(alpha: number, time: number, camera: Camera): void {
    this.#culler.set(camera);
    for (const [kind, parts] of this.#parts) {
      for (const { mesh } of parts) mesh.count = 0;
      let nearest = Infinity;
      this.#fauna.of(kind).forEach((body, index) => {
        if (body.away) return;
        const x = MathUtils.lerp(body.previousX, body.x, alpha);
        const y = MathUtils.lerp(body.previousY, body.y, alpha);
        const z = MathUtils.lerp(body.previousZ, body.z, alpha);
        this.#position.set(x, y, z);
        const away = this.#position.distanceTo(camera.position);
        if (away > DRAW_DISTANCE[kind] || !this.#culler.sees(this.#position, 3)) return;
        nearest = Math.min(nearest, away);
        const yaw = body.previousYaw + wrapAngle(body.yaw - body.previousYaw) * alpha;
        const ahead = body.sit * REST.sit.ahead * body.scale;
        this.#position.x -= Math.sin(yaw) * ahead;
        this.#position.y -= (body.sit * REST.sit.drop + body.lie * REST.lie.drop) * body.scale;
        this.#position.z -= Math.cos(yaw) * ahead;
        this.#angles.set(body.sit * REST.sit.pitch + body.pitch, yaw, body.bank, 'YXZ');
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
          if (part.role === 'lid' && (body.lie < REST.shut || body.bow < REST.shut)) continue;
          part.joints.forEach((joint, place) => {
            const number = (part.first ?? 0) + place;
            // A swimming duck keeps its feet to itself.
            if (part.role === 'leg' && body.afloat) return;
            this.#pose(kind, part.role, number, body, time + index * 1.37);
            this.#position.set(...joint);
            if (part.role === 'head' || part.role === 'lid')
              this.#position.y -= body.lie * body.bow * REST.nod.drop;
            this.#turn.setFromEuler(this.#angles);
            this.#size.setScalar(1);
            this.#joint.compose(this.#position, this.#turn, this.#size);
            if (part.knee) {
              this.#position.set(...part.knee);
              this.#angles.set(bendOf(kind, number, body), 0, 0, 'YXZ');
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
          kind === 'cow' ||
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
    angles.order = 'YXZ';
    switch (role) {
      case 'body':
      case 'fold':
        // A walking duck or hen rocks from side to side.
        angles.set(0, 0, isGrazer(kind) ? 0 : Math.sin(body.stride) * 0.08 * body.pace);
        return;
      case 'head':
      case 'lid': {
        const [up, down] = BOW[kind];
        angles.set(MathUtils.lerp(up, down, body.bow), body.look * (1 - body.bow * 0.6), 0);
        // A grazing buffalo moves its jaw; a walking hen nods.
        if (isGrazer(kind)) angles.x += Math.sin(time * 4) * 0.025 * body.bow;
        // Sitting up, a cat holds its head level all the same.
        else if (kind === 'cat') {
          angles.x -= body.sit * REST.sit.pitch * 0.92;
          angles.x += body.lie * body.bow * REST.nod.lift;
          angles.z = body.lie * body.bow * REST.nod.roll;
        } else if (!body.afloat) angles.x += Math.sin(body.stride * 2) * 0.12 * body.pace;
        return;
      }
      case 'tail': {
        const { sit, lie, curl } = REST;
        const rests = Math.max(body.sit, body.lie);
        const sway = Math.sin(time * 1.9) * (kind === 'cat' ? 0.22 : 0.45);
        // Its roll comes first and its pitch last, so that it lies flat whatever the body does.
        angles.set(
          0.1 * (1 - rests) + body.sit * sit.tail[0] + body.lie * lie.tail[0],
          rests * curl + sway * rests * 0.4,
          sway * (1 - rests) + body.sit * sit.tail[1] + body.lie * lie.tail[1],
          'XYZ',
        );
        return;
      }
      case 'leg':
      case 'shin': {
        // In the air an egret trails its legs behind it.
        const trail = kind === 'egret' ? body.wings * body.pace * -1.45 : 0;
        const swing = Math.sin(body.stride + (LEG_PHASE[number] ?? 0)) * LEG_SWING * body.pace;
        const { sit, lie } = REST;
        const front = number < 2;
        const rest =
          body.sit * (front ? sit.fore : sit.hind[0]) +
          body.lie * (front ? lie.fore[0] : lie.hind[0]);
        const paw = number === 0 ? body.paw : 0;
        angles.set(trail + swing * (1 - body.wings) + rest + paw, 0, 0);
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

const isGrazer = (kind: AnimalKind): boolean => kind === 'buffalo' || kind === 'cow';

/** How far the lower part of a leg is bent against the upper one, as a pitch in radians. */
function bendOf(kind: AnimalKind, number: number, body: AnimalBody): number {
  // Bent while the leg swings forward, straight while it carries the animal.
  const lifted = Math.max(Math.cos(body.stride + (LEG_PHASE[number] ?? 0)), 0) * body.pace;
  if (kind === 'egret') return -lifted * (1 - body.wings) * KNEE_BEND * 1.4;
  if (kind === 'cat') {
    const { sit, lie } = REST;
    const rest =
      number < 2 ? body.lie * lie.fore[1] : body.sit * sit.hind[1] + body.lie * lie.hind[1];
    return rest + lifted * KNEE_BEND * (number < 2 ? 0.8 : -0.8);
  }
  return lifted * KNEE_BEND * (number < 2 ? -1 : 0.7);
}
