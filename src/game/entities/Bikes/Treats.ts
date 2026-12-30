import {
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { sipAt } from '../../pastimes/bikes/Manner';
import { Facets } from '../../world/kit/facets';
import { tube, turned, type Point } from '../../world/kit/shapes';
import type { FigureCrew } from '../Figure/FigureCrew';
import { createBones, poseBones } from '../Figure/figureBones';
import type { FigureBoneName } from '../Figure/figureModel';
import { drinkUp } from '../Figure/saddlePoses';
import { createPose, type PlayerPose } from '../Player/PlayerAnimator';
import { HAND_DROP } from '../Player/playerRig';

const MOST = 8;
/** In the hand, a little before the palm. */
const HELD = { y: -HAND_DROP - 0.012, z: -0.062 } as const;
/** So far a glass is tipped with a mouthful. */
const TIPPED = 0.95;

/** Somebody who is honoured: one of the village, by their number in the crew, or a player. */
export interface Guest {
  /** From 1; the winner has the garland too. */
  place: number;
  /** Their number among those of the village; -1 for a player, who stands here. */
  rider: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** How the player of this window stands just now; null for anybody else. */
  pose: PlayerPose | null;
}

/**
 * What everybody gets who has come through: the winner a garland of coconut leaves, and everybody
 * a glass of nước mía, the last one too. The glasses are on the tray first, and then in their hands.
 */
export class Treats {
  readonly object = new Group();
  readonly #glasses: InstancedMesh;
  readonly #garland: Mesh;
  /** A body that nobody sees, for where the hands and the shoulders of players are. */
  readonly #bones = createBones('race-guest');
  readonly #standing = createPose();
  readonly #matrix = new Matrix4();
  readonly #turned = new Matrix4();
  readonly #spot = new Vector3();
  readonly #tilt = new Quaternion();
  readonly #euler = new Euler(0, 0, 0, 'YXZ');
  readonly #size = new Vector3(1, 1, 1);
  readonly #trayAt: (x: number, y: number, z: number, target: Vector3) => Vector3 | null;

  constructor(trayAt: (x: number, y: number, z: number, target: Vector3) => Vector3 | null) {
    this.#trayAt = trayAt;
    this.#glasses = new InstancedMesh(
      createGlass(),
      new MeshLambertMaterial({ vertexColors: true }),
      MOST,
    );
    this.#garland = new Mesh(createGarland(), new MeshLambertMaterial({ vertexColors: true }));
    this.#garland.castShadow = true;
    this.#garland.matrixAutoUpdate = false;
    this.object.name = 'race-treats';
    this.object.add(this.#glasses, this.#garland);
    for (const mesh of [this.#glasses, this.#garland]) mesh.frustumCulled = false;
  }

  /** `since` everybody was honoured; null while nobody is, and only the tray has glasses. */
  update(guests: readonly Guest[], since: number | null, crew: FigureCrew): void {
    let count = 0;
    this.#garland.visible = false;
    for (let slot = 0; slot < MOST; slot += 1) {
      const guest = since === null ? undefined : guests[slot];
      const sip = guest && since !== null ? sipAt(since - Math.max(guest.rider, 0) * 0.25) : null;
      if (guest) {
        if (guest.rider < 0) this.#stand(guest, sip);
        if (guest.place === 1) this.#crown(guest, crew);
      }
      const placed = guest && sip !== null ? this.#hand(guest, sip, crew) : this.#onTray(slot);
      if (!placed) continue;
      this.#glasses.setMatrixAt(count, this.#matrix);
      count += 1;
    }
    this.#glasses.count = count;
    this.#glasses.visible = count > 0;
    this.#glasses.instanceMatrix.needsUpdate = true;
  }

  #stand({ x, y, z, yaw, pose }: Guest, sip: number | null): void {
    const { body } = this.#bones;
    const standing = this.#standing;
    Object.assign(standing, pose ?? REST);
    if (!pose && sip !== null) drinkUp(standing, sip, 1);
    poseBones(this.#bones, standing);
    // The root of a figure is where it stands; its body hangs from there.
    this.#turned.makeRotationY(yaw).setPosition(x, y, z);
    body.updateMatrix();
    body.matrixWorld.multiplyMatrices(this.#turned, body.matrix);
    for (const child of body.children) child.updateMatrixWorld(true);
  }

  #boneOf(guest: Guest, bone: FigureBoneName, crew: FigureCrew): Matrix4 | null {
    return guest.rider < 0 ? this.#bones[bone].matrixWorld : crew.boneOf(guest.rider, bone);
  }

  /** Round the neck, and down over the chest. */
  #crown(guest: Guest, crew: FigureCrew): void {
    const bone = this.#boneOf(guest, 'torso', crew);
    if (!bone) return;
    this.#garland.matrix.copy(bone);
    this.#garland.matrixWorldNeedsUpdate = true;
    this.#garland.visible = true;
  }

  /** In the right hand: upright, but for as long as they drink. */
  #hand(guest: Guest, sip: number, crew: FigureCrew): boolean {
    const bone = this.#boneOf(guest, 'right-forearm', crew);
    if (!bone) return false;
    this.#spot.set(0, HELD.y, HELD.z).applyMatrix4(bone);
    this.#tilt.setFromEuler(this.#euler.set(sip * TIPPED, guest.yaw, 0, 'YXZ'));
    this.#matrix.compose(this.#spot, this.#tilt, this.#size);
    return true;
  }

  #onTray(slot: number): boolean {
    const turn = (slot / (MOST - 1)) * Math.PI * 2;
    const out = slot === 0 ? 0 : 0.145;
    const at = this.#trayAt(Math.cos(turn) * out, 0.055, Math.sin(turn) * out, this.#spot);
    if (!at) return false;
    this.#matrix.makeTranslation(at);
    return true;
  }
}

const REST = createPose();

/** A small glass of nước mía with ice in it, and a straw; its middle is at the origin. */
function createGlass(): BufferGeometry {
  return mergeColoredParts([
    {
      geometry: turned(
        [
          [0, -0.055],
          [0.026, -0.055],
          [0.034, 0.04],
          [0, 0.04],
        ],
        12,
      ),
      color: '#C6D45C',
    },
    { geometry: new CylinderGeometry(0.0345, 0.033, 0.016, 12), color: '#F2F7E4', y: 0.047 },
    {
      geometry: new SphereGeometry(0.013, 6, 5),
      color: '#FFFFFF',
      ...{ x: 0.012, y: 0.05, z: 0.008 },
    },
    {
      geometry: tube([0.008, 0.03, -0.008], [0.03, 0.115, -0.018], 0.0055, 5),
      color: PALETTE.plasticRed,
    },
  ]);
}

/** Vòng lá dừa: folded leaves all round a cord, with red and yellow flowers between them. */
function createGarland(): BufferGeometry {
  const at = (turn: number): Point => {
    const front = 0.5 - 0.5 * Math.cos(turn);
    // Round the neck behind, wide over the shoulders, and low before the chest.
    return [
      Math.sin(turn) * (0.13 + 0.03 * Math.sin(turn) ** 2),
      0.335 - front ** 1.4 * 0.2,
      0.085 - front * 0.285,
    ];
  };
  const parts: ColoredPart[] = [];
  const leaves = [new Facets(), new Facets()] as const;
  const count = 34;
  for (let index = 0; index < count; index += 1) {
    const [here, next] = [
      at((index / count) * Math.PI * 2),
      at(((index + 1) / count) * Math.PI * 2),
    ];
    parts.push({ geometry: tube(here, next, 0.018, 5), color: PALETTE.deepFoliage });
    const turn = index * 2.1;
    for (const by of [0, Math.PI]) {
      const [up, out] = [Math.cos(turn + by) * 0.075, Math.abs(Math.sin(turn + by)) * 0.04 + 0.02];
      const flat = Math.hypot(here[0], here[2]) || 1;
      const tip: Point = [
        next[0] + (here[0] / flat) * out,
        next[1] + up,
        next[2] + (here[2] / flat) * out,
      ];
      for (const behind of [-4, 4])
        leaves[index % 2 === 0 ? 0 : 1].triangle(
          [here[0], here[1] - 0.018, here[2]],
          [here[0], here[1] + 0.018, here[2]],
          tip,
          [here[0], here[1], behind],
        );
    }
  }
  parts.push(
    { geometry: leaves[0].build(), color: PALETTE.palmLeaf },
    { geometry: leaves[1].build(), color: PALETTE.leafLight },
  );
  for (let index = 0; index < 11; index += 1) {
    const [x, y, z] = at(((index + 0.5) / 11) * Math.PI * 2);
    const away = Math.hypot(x, z) || 1;
    parts.push({
      geometry: new SphereGeometry(0.03, 8, 6),
      color: index % 2 === 0 ? PALETTE.plasticRed : PALETTE.gold,
      ...{ x: x + (x / away) * 0.018, y, z: z + (z / away) * 0.018 },
    });
  }
  return mergeColoredParts(parts);
}
