import { BufferGeometry, Group, Mesh, MeshBasicMaterial, Points, Vector3 } from 'three';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { Hands } from '../Figure/Hands';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { CandleLight, LANTERN_DROP, lanternParts } from './lanternModels';

/** How far it swings with a step, as a share of the angle between the legs. */
const SWING = 0.3;
/** The light it throws on the ground around whoever carries it. */
const POOL = 2.6;

/**
 * A lit lantern in somebody's left hand, with the light round it and at their feet. It is painted,
 * and lights nothing else: a real light would cost every surface of the village something.
 */
export class HandLantern {
  readonly object = new Group();
  readonly #lantern: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly #light = new CandleLight(1.7);
  readonly #glow: Points;
  readonly #pool: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly #hands = new Hands(FIGURE_LOOKS.player.scale);

  constructor() {
    this.object.name = 'hand-lantern';
    this.object.visible = false;
    this.#lantern = new Mesh(
      mergeColoredParts(lanternParts(true)),
      new MeshBasicMaterial({ vertexColors: true }),
    );
    this.#lantern.rotation.order = 'YXZ';
    this.#glow = new Points(
      new BufferGeometry().setFromPoints([new Vector3(0, -LANTERN_DROP, 0)]),
      this.#light.air,
    );
    this.#lantern.add(this.#glow);
    this.#pool = new Mesh(CandleLight.disc(POOL), this.#light.pool);
    this.object.add(this.#lantern, this.#pool);
  }

  /** From the left hand of somebody at `feet`, facing `yaw`, in their pose; `time` lets it flicker. */
  hang(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose, time: number): void {
    const { object } = this.#hands;
    object.position.copy(feet);
    object.rotation.y = yaw;
    this.#hands.take(pose);
    this.#hands.at(-1, this.#lantern.position);
    this.#lantern.rotation.set(-(pose.rightLeg - pose.leftLeg) * SWING, yaw, 0);
    this.#pool.position.set(feet.x, feet.y + 0.07, feet.z);
    this.#pool.scale.setScalar(1 + Math.sin(time * 9) * 0.02 + Math.sin(time * 5.3) * 0.025);
  }

  dispose(): void {
    this.#lantern.geometry.dispose();
    this.#lantern.material.dispose();
    this.#glow.geometry.dispose();
    this.#pool.geometry.dispose();
    this.#light.dispose();
  }
}
