import { Group } from 'three';
import type { Motion } from '../../../../shared/motion';
import type { Fellow } from '../../pastimes/group/Fellow';
import { Hands } from '../Figure/Hands';
import type { PlayerPose } from '../Player/PlayerAnimator';
import type { BoneOf } from './BoneOf';

/** A friend, whose window tells how their joints are bent. */
export interface PosedFellow extends Fellow {
  /** How fast their feet carry them, in meters per second. */
  readonly pace: number;
  readonly friend: { readonly track: { readonly motion: Motion } };
}

/** Where the players themselves have their hands: the one of this window, and all of their friends. */
export class PlayerHands {
  readonly #hands = new Map<number, Hands>();
  readonly #bones = new Map<number, BoneOf>();
  readonly #seen = new Set<number>();
  /** Nothing to be drawn: only for the bones to have somebody whom they hang from. */
  readonly #unseen = new Group();

  /** Before everybody is placed for a picture: nobody is there. */
  begin(): void {
    this.#seen.clear();
  }

  /** Somebody stands there, turned by `yaw`, in this pose. */
  put(who: number, x: number, y: number, z: number, yaw: number, pose: PlayerPose): void {
    let hands = this.#hands.get(who);
    if (!hands) {
      hands = new Hands(1);
      this.#hands.set(who, hands);
      this.#unseen.add(hands.object);
      const own = hands;
      this.#bones.set(who, (bone) => own.bone(bone));
    }
    hands.object.position.set(x, y, z);
    hands.object.rotation.y = yaw;
    hands.take(pose);
    this.#seen.add(who);
  }

  bonesOf(who: number): BoneOf | null {
    return this.#seen.has(who) ? (this.#bones.get(who) ?? null) : null;
  }
}
