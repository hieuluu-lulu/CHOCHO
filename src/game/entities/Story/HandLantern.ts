import {
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Points,
  Vector3,
  type MeshMatcapMaterial,
} from 'three';
import { STORY_LANTERN, type LanternKind } from '../../../data/fair';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { createGlowing, lanternShape, STICK_TIP, stickParts, TURNED } from '../Fair/LanternShapes';
import { Hands } from '../Figure/Hands';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { CandleLight } from './lanternModels';

/** How far it swings with a step, as a share of the angle between the legs. */
const SWING = 0.3;
/** On a thread from a stick it never hangs quite still. */
const SWAY = { step: 0.22, idle: 0.07, side: 0.05 } as const;
/** The light it throws on the ground around whoever carries it. */
const POOL = 2.6;
const OUT = 0.6;

/**
 * A lit lantern in somebody's left hand, with the light round it and at their feet. It is painted,
 * and lights nothing else: a real light would cost every surface of the village something. The
 * round one hangs right from the hand, and those from the fair from the end of a stick.
 */
export class HandLantern {
  readonly object = new Group();
  readonly #paper = new MeshBasicMaterial({ vertexColors: true });
  /** Only whoever carries one from the fair needs this, and the stick. */
  #cellophane: MeshMatcapMaterial | null = null;
  #stick: Mesh<BufferGeometry, MeshLambertMaterial> | null = null;
  #kind: LanternKind = STORY_LANTERN;
  readonly #lantern: Mesh<BufferGeometry, MeshBasicMaterial | MeshMatcapMaterial>;
  readonly #light = new CandleLight(1.7);
  readonly #glow: Points;
  readonly #pool: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly #hands = new Hands(FIGURE_LOOKS.player.scale);

  constructor() {
    this.object.name = 'hand-lantern';
    this.object.visible = false;
    const { shape, drop } = lanternShape(this.#kind);
    this.#lantern = new Mesh(shape, this.#paper);
    this.#lantern.rotation.order = 'YXZ';
    this.#glow = new Points(new BufferGeometry().setFromPoints([new Vector3()]), this.#light.air);
    this.#glow.position.y = -drop;
    this.#lantern.add(this.#glow);
    this.#pool = new Mesh(CandleLight.disc(POOL), this.#light.pool);
    this.object.add(this.#lantern, this.#pool);
  }

  /** Which one it is. */
  take(kind: LanternKind): void {
    if (kind === this.#kind) return;
    this.#kind = kind;
    const { shape, drop } = lanternShape(kind);
    this.#lantern.geometry = shape;
    this.#glow.position.y = -drop;
    if (kind === STORY_LANTERN) this.#lantern.material = this.#paper;
    else {
      this.#cellophane ??= createGlowing();
      this.#lantern.material = this.#cellophane;
      if (!this.#stick) {
        const wood = new MeshLambertMaterial({ vertexColors: true });
        this.#stick = new Mesh(mergeColoredParts(stickParts()), wood);
        this.object.add(this.#stick);
      }
    }
    if (this.#stick) this.#stick.visible = kind !== STORY_LANTERN;
  }

  /** From the left hand of somebody at `feet`, facing `yaw`, in their pose; `time` lets it flicker. */
  hang(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose, time: number): void {
    const { object } = this.#hands;
    object.position.copy(feet);
    object.rotation.y = yaw;
    this.#hands.take(pose);
    const { position, rotation } = this.#lantern;
    this.#hands.at(-1, position);
    const step = pose.rightLeg - pose.leftLeg;
    if (this.#stick?.visible === true) {
      this.#stick.position.copy(position);
      this.#stick.rotation.y = yaw;
      const { x, y, z } = STICK_TIP;
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      position.x += x * cos + z * sin;
      position.y += y;
      position.z += z * cos - x * sin;
      const [sway, side] = [Math.sin(time * 1.7), Math.sin(time * 1.3 + 0.6)];
      rotation.set(
        -step * SWAY.step + sway * SWAY.idle,
        yaw + TURNED + side * 0.12,
        side * SWAY.side,
      );
    } else rotation.set(-step * SWING, yaw, 0);
    // Out on a stick it takes its light along: that much of the way there.
    const out = this.#kind === STORY_LANTERN ? 0 : OUT;
    this.#pool.position.set(
      feet.x + (position.x - feet.x) * out,
      feet.y + 0.07,
      feet.z + (position.z - feet.z) * out,
    );
    this.#pool.scale.setScalar(1 + Math.sin(time * 9) * 0.02 + Math.sin(time * 5.3) * 0.025);
  }

  dispose(): void {
    // Others may carry one like it: it is sent to the graphics card again for them.
    this.#lantern.geometry.dispose();
    this.#paper.dispose();
    this.#cellophane?.matcap?.dispose();
    this.#cellophane?.dispose();
    this.#stick?.geometry.dispose();
    this.#stick?.material.dispose();
    this.#glow.geometry.dispose();
    this.#pool.geometry.dispose();
    this.#light.dispose();
  }
}
