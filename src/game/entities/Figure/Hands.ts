import { Group, type Matrix4, type Vector3 } from 'three';
import { HAND_DROP } from '../Player/playerRig';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { createBones, poseBones } from './figureBones';
import type { FigureBoneName } from './figureModel';

/** The mouth, seen from where the head turns: up, and out to the front of the face. */
const MOUTH = { up: 0.13, ahead: 0.3 } as const;

/**
 * Where somebody has their hands: a skeleton without a body that takes the pose of a figure, so
 * that what the figure holds can go exactly where its hands go.
 */
export class Hands {
  /** Put this where the figure is: between its feet. */
  readonly object = new Group();
  readonly #bones = createBones('hands');

  /** `scale` is that of the figure's look. */
  constructor(scale: number) {
    this.object.scale.setScalar(scale);
    this.object.add(this.#bones.body);
  }

  take(pose: PlayerPose): void {
    poseBones(this.#bones, pose);
    this.object.updateMatrixWorld(true);
  }

  /** The middle of a fist: of the left one for -1. */
  at(side: -1 | 1, out: Vector3): Vector3 {
    const bone = this.#bones[side < 0 ? 'left-forearm' : 'right-forearm'];
    return bone.localToWorld(out.set(0, -HAND_DROP, 0));
  }

  /** Where one of the bones is in the world, and how it is turned. */
  bone(name: FigureBoneName): Matrix4 {
    return this.#bones[name].matrixWorld;
  }

  /** Where a spot of the upper body is, given from the hips: up, to the right, and back. */
  body(out: Vector3): Vector3 {
    return this.#bones.torso.localToWorld(out);
  }

  /** Where the head is in the world, and how it is turned, for whatever is worn on it. */
  get head(): Matrix4 {
    return this.#bones.head.matrixWorld;
  }

  mouth(out: Vector3): Vector3 {
    return this.#bones.head.localToWorld(out.set(0, MOUTH.up, -MOUTH.ahead));
  }
}
