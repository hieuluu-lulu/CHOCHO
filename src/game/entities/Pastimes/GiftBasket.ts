import { Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { GIFTS, type Gift } from '../../../data/feast';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { GIFT_HANDLE, giftParts } from '../../world/kit/gifts';
import { Hands } from '../Figure/Hands';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** How far it swings with a step: against the legs, as a share of the angle between them. */
const SWING = 0.2;

/** A gift for the feast in somebody's hand: it hangs from it by its handle, and swings as they go. */
export class GiftBasket {
  readonly object = new Group();
  readonly #baskets: ReadonlyMap<Gift, Mesh>;
  readonly #material = new MeshLambertMaterial({ vertexColors: true });
  readonly #hands = new Hands(FIGURE_LOOKS.player.scale);
  readonly #right = new Vector3();

  constructor() {
    this.object.name = 'gift-basket';
    this.object.visible = false;
    this.object.rotation.order = 'YXZ';
    this.#baskets = new Map(
      GIFTS.map((gift) => {
        const basket = new Mesh(mergeColoredParts(giftParts(gift)), this.#material);
        basket.castShadow = true;
        this.object.add(basket);
        return [gift, basket] as const;
      }),
    );
  }

  /** Shows this one; null for none. */
  show(gift: Gift | null): void {
    this.object.visible = gift !== null;
    for (const [each, basket] of this.#baskets) basket.visible = each === gift;
  }

  /** From the left hand of somebody who is at `feet`, facing `yaw`, in their pose. */
  hang(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose): void {
    this.#take(feet, yaw, pose);
    const { position, rotation } = this.object;
    this.#hands.at(-1, position);
    const swing = (pose.rightLeg - pose.leftLeg) * SWING;
    // It hangs by its handle: what swings out is the basket below it.
    position.y -= Math.cos(swing) * GIFT_HANDLE;
    position.x -= -Math.sin(yaw) * Math.sin(swing) * GIFT_HANDLE;
    position.z -= -Math.cos(yaw) * Math.sin(swing) * GIFT_HANDLE;
    rotation.set(-swing, yaw + Math.PI / 2, 0);
  }

  /** On both hands of somebody, held out in front of them. */
  carry(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose): Vector3 {
    this.#take(feet, yaw, pose);
    const { position, rotation } = this.object;
    this.#hands.at(-1, position).add(this.#hands.at(1, this.#right)).multiplyScalar(0.5);
    position.x -= Math.sin(yaw) * 0.08;
    position.z -= Math.cos(yaw) * 0.08;
    position.y -= 0.05;
    rotation.set(0, yaw, 0);
    return position;
  }

  /** It stands here. */
  stand(x: number, y: number, z: number, yaw: number): void {
    this.object.position.set(x, y, z);
    this.object.rotation.set(0, yaw, 0);
  }

  dispose(): void {
    for (const basket of this.#baskets.values()) basket.geometry.dispose();
    this.#material.dispose();
  }

  #take(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose): void {
    const { object } = this.#hands;
    object.position.copy(feet);
    object.rotation.y = yaw;
    this.#hands.take(pose);
  }
}
