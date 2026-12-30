import { Bone, Euler, Quaternion } from 'three';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { HIP_HEIGHT } from '../Player/playerRig';
import { FIGURE_BONES, FIGURE_RIG, type FigureBoneName } from './figureModel';

export type FigureBones = Readonly<Record<FigureBoneName, Bone>>;

/** Bones laid out as the rig says, each hanging from its parent and named after the figure. */
export function createBones(name: string): FigureBones {
  const bones = Object.fromEntries(
    FIGURE_BONES.map((bone) => {
      const created = new Bone();
      created.name = `${name}-${bone}`;
      return [bone, created];
    }),
  ) as Record<FigureBoneName, Bone>;
  for (const bone of FIGURE_BONES) {
    const { parent, x, y, z } = FIGURE_RIG[bone];
    bones[bone].position.set(x, y, z);
    if (parent) bones[parent].add(bones[bone]);
  }
  return bones;
}

/** The thighs of whoever sits cross-legged: out to the sides, so that the shins lie before them. */
const FOLDED = {
  left: new Quaternion().setFromEuler(new Euler(2.875, 0.67, -1.557)),
  right: new Quaternion().setFromEuler(new Euler(2.988, -0.75, 1.64)),
} as const;

/** A pose of somebody who may sit cross-legged: how far, from 0 to 1. */
export interface FoldedPose extends PlayerPose {
  folded?: number;
}

/** Puts a person into a pose. */
export function poseBones(bones: FigureBones, pose: FoldedPose): void {
  // The body hangs from the ground up, but is tipped over at the hips: they stay where they are.
  const { tilt } = pose;
  const [up, back] = tilt === 0 ? [0, 0] : [1 - Math.cos(tilt), -Math.sin(tilt)];
  bones.body.position.set(0, pose.bob + up * HIP_HEIGHT, pose.offsetZ + back * HIP_HEIGHT);
  bones.body.rotation.x = tilt;
  bones.body.scale.set(1 + pose.squash * 0.5, 1 - pose.squash, 1 + pose.squash * 0.5);
  bones.torso.rotation.set(-pose.lean, pose.twist, 0);
  bones.head.rotation.set(pose.nod, pose.headYaw, 0, 'YXZ');
  bones['left-leg'].rotation.set(pose.leftLeg, 0, 0);
  bones['right-leg'].rotation.set(pose.rightLeg, 0, 0);
  if (pose.folded) {
    bones['left-leg'].quaternion.slerp(FOLDED.left, pose.folded);
    bones['right-leg'].quaternion.slerp(FOLDED.right, pose.folded);
  }
  // Knees only bend backwards, elbows only forwards.
  bones['left-shin'].rotation.x = -pose.leftKnee;
  bones['right-shin'].rotation.x = -pose.rightKnee;
  bones['left-arm'].rotation.set(pose.leftArm, 0, -pose.leftArmSpread);
  bones['right-arm'].rotation.set(pose.rightArm, 0, pose.rightArmSpread);
  bones['left-forearm'].rotation.x = pose.leftElbow;
  bones['right-forearm'].rotation.x = pose.rightElbow;
}
