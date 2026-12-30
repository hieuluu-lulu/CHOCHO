import { CylinderGeometry, Mesh, MeshLambertMaterial, Vector3, type BufferGeometry } from 'three';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';
import { Hands } from '../Figure/Hands';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** So long from the grip to the tip, and so much of that is blade. */
export const PADDLE_LENGTH = 1.34;
const LENGTH = PADDLE_LENGTH;
const BLADE = 0.42;
const UP = new Vector3(0, 1, 0);

/**
 * Cây dầm: the short paddle that whoever comes along in a boat rows with. One hand is on the grip
 * at its end, the other on the shaft, and it goes wherever those two are.
 */
export class HandPaddle {
  readonly object: Mesh<BufferGeometry, MeshLambertMaterial>;
  readonly #hands = new Hands(FIGURE_LOOKS.player.scale);
  readonly #grip = new Vector3();
  readonly #along = new Vector3();

  constructor() {
    this.object = new Mesh(createPaddle(), new MeshLambertMaterial({ vertexColors: true }));
    this.object.name = 'hand-paddle';
    this.object.castShadow = true;
    this.object.visible = false;
  }

  /**
   * Puts it into the hands of somebody who is at `feet`, facing `yaw`, in their pose; to `port`
   * for whoever paddles on the left, with the other hand on the grip.
   */
  hold(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose, port = false): void {
    const { object } = this.#hands;
    object.position.copy(feet);
    object.rotation.y = yaw;
    this.#hands.take(pose);
    this.#hands.at(port ? 1 : -1, this.#grip);
    this.#hands
      .at(port ? -1 : 1, this.#along)
      .sub(this.#grip)
      .normalize();
    this.object.visible = true;
    this.object.position.copy(this.#grip);
    this.object.quaternion.setFromUnitVectors(UP, this.#along);
  }

  /** The tip of its blade, as it was last held. */
  tip(out: Vector3): Vector3 {
    return out.copy(this.#grip).addScaledVector(this.#along, LENGTH - BLADE * 0.3);
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}

/** Along +Y from the grip to the tip of the blade, which may be painted. */
export function createPaddle(paint: string = PALETTE.sunlitCream): BufferGeometry {
  const neck = LENGTH - BLADE;
  return mergeColoredParts([
    { geometry: tube([-0.055, -0.02, 0], [0.055, -0.02, 0], 0.022, 6), color: PALETTE.woodDark },
    { geometry: tube([0, -0.03, 0], [0, neck + 0.08, 0], 0.019, 6, 0.021), color: PALETTE.wood },
    {
      geometry: new CylinderGeometry(0.082, 0.03, BLADE * 0.4, 10).scale(1, 1, 0.2),
      color: PALETTE.wood,
      y: neck + BLADE * 0.2,
    },
    {
      geometry: new CylinderGeometry(0.066, 0.082, BLADE * 0.6, 10).scale(1, 1, 0.2),
      color: paint,
      y: neck + BLADE * 0.7,
    },
  ]);
}
