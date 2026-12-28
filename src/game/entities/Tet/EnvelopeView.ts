import { Group, MathUtils, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { TET_CONFIG } from '../../../data/tet';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { LionTreat } from '../../pastimes/tet/LionTreat';
import { Hands } from '../Figure/Hands';
import { envelopeParts } from '../Pastimes/tradeGoods';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** In the last moment before the lion snaps it is on its way into the mouth. */
const PULLED = 0.16;

/** The red envelope that the player holds out to the lion, until it is gone. */
export class EnvelopeView {
  readonly object = new Group();
  readonly #treat: LionTreat;
  readonly #hands = new Hands(FIGURE_LOOKS.player.scale);
  readonly #other = new Vector3();

  constructor(treat: LionTreat) {
    this.#treat = treat;
    const mesh = new Mesh(
      mergeColoredParts(envelopeParts()),
      new MeshLambertMaterial({ vertexColors: true }),
    );
    mesh.castShadow = true;
    this.object.name = 'lion-envelope';
    this.object.add(mesh);
  }

  update(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose): void {
    const { holding, arms, time } = this.#treat;
    this.object.visible = holding && arms.hold > 0.1;
    if (!this.object.visible) return;
    const hands = this.#hands;
    hands.object.position.copy(feet);
    hands.object.rotation.y = yaw;
    hands.take(pose);
    const { position, rotation } = this.object;
    hands.at(-1, position).add(hands.at(1, this.#other)).multiplyScalar(0.5);
    const { snap } = TET_CONFIG.lion;
    const pulled = MathUtils.smoothstep(time, snap - PULLED, snap) * 0.42;
    position.x -= Math.sin(yaw) * (0.05 + pulled);
    position.z -= Math.cos(yaw) * (0.05 + pulled);
    rotation.set(-0.5, yaw, 0, 'YXZ');
  }
}
