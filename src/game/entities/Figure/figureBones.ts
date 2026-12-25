import { Bone } from 'three';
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

/** Puts a person into a pose. */
export function poseBones(bones: FigureBones, pose: PlayerPose): void {
  // The body hangs from the ground up, but is tipped over at the hips: they stay where they are.
  const { tilt } = pose;
  const [up, back] = tilt === 0 ? [0, 0] : [1 - Math.cos(tilt), -Math.sin(tilt)];
  bones.body.position.set(0, pose.bob + up * HIP_HEIGHT, pose.offsetZ + back * HIP_HEIGHT);
  bones.body.rotation.x = tilt;
  bones.body.scale.set(1 + pose.squash * 0.5, 1 - pose.squash, 1 + pose.squash * 0.5);
  bones.torso.rotation.set(-pose.lean, pose.twist, 0);
  bones.head.rotation.set(pose.nod, pose.headYaw, 0, 'YXZ');
  bones['left-leg'].rotation.x = pose.leftLeg;
  bones['right-leg'].rotation.x = pose.rightLeg;
  // Knees only bend backwards, elbows only forwards.
  bones['left-shin'].rotation.x = -pose.leftKnee;
  bones['right-shin'].rotation.x = -pose.rightKnee;
  bones['left-arm'].rotation.set(pose.leftArm, 0, -pose.leftArmSpread);
  bones['right-arm'].rotation.set(pose.rightArm, 0, pose.rightArmSpread);
  bones['left-forearm'].rotation.x = pose.leftElbow;
  bones['right-forearm'].rotation.x = pose.rightElbow;
}
