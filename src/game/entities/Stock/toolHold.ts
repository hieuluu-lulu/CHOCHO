import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { HAND_DROP } from '../Player/playerRig';

/**
 * How what one has for the animals lies in the hand: a bucket hangs straight down from it whatever
 * the arm does, a basket stays level, and a pole lies in both hands. All of it is told by the
 * forearms, so that whoever only knows how somebody's joints are bent sees it as they do.
 */

/** Those that do not go rigidly along with a forearm. */
export type LevelTool =
  ('bucket' | 'empty-bucket' | 'pole' | 'dipper' | 'scoop') | ('rice-basket' | 'egg-basket');

const { smoothstep } = MathUtils;

/**
 * How far a forearm is raised, in radians from hanging down, when something begins to be poured, and
 * when all of it is out; and how far it is tipped then.
 */
export const TIPS = {
  bucket: { from: 1.36, to: 1.86, angle: 1.8 },
  dipper: { from: 1.85, to: 2.4, angle: 1.75 },
} as const;
/**
 * To be tipped, a bucket is held by both its sides, and no longer by its bail: this is at the hand
 * then. They take hold of it there while the forearm goes up between these two angles.
 */
const BUCKET_SIDE = { x: 0.13, y: -0.26, from: 0.85, to: 1.25 } as const;
/** The basket leans outwards a little, for whoever takes grain out of it. */
const OUTWARDS = 0.12;
/** Its rim lies in the hand; its middle is behind that, on the hip. */
const BASKET_AT = { x: 0.14, z: 0.05 } as const;

const DOWN = new Vector3(0, -1, 0);
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const arm = new Quaternion();
const turn = new Quaternion();
const tip = new Quaternion();
const level = new Quaternion();
const along = new Vector3();
const across = new Vector3();
const up = new Vector3();
const other = new Vector3();
const basis = new Matrix4();

/** How far a forearm is raised from hanging down, from its turn in the world. */
const raiseOf = (forearm: Quaternion): number =>
  Math.acos(MathUtils.clamp(-along.copy(DOWN).applyQuaternion(forearm).y, -1, 1));

/** How far something is tipped that is held by a forearm that is raised so far. */
export function tipOf(tool: keyof typeof TIPS, raise: number): number {
  const { from, to, angle } = TIPS[tool];
  return smoothstep(raise, from, to) * angle;
}

/** Turns `mesh`, which hangs on one forearm of the two, the way that the thing is held. */
export function holdLevel(tool: LevelTool, mesh: Object3D, right: Object3D, left: Object3D): void {
  const flat = tool === 'rice-basket' || tool === 'egg-basket';
  const held = flat ? left : right;
  held.updateWorldMatrix(true, false);
  held.getWorldQuaternion(arm);
  let raise = 0;
  if (tool === 'pole') {
    left.updateWorldMatrix(true, false);
    along.set(0, -HAND_DROP, 0).applyMatrix4(right.matrixWorld);
    other.set(0, -HAND_DROP, 0).applyMatrix4(left.matrixWorld);
    along.sub(other).normalize();
    across.crossVectors(along, Y).normalize();
    up.crossVectors(across, along);
    turn.setFromRotationMatrix(basis.makeBasis(along, up, across));
  } else {
    raise = raiseOf(arm);
    along.copy(X).applyQuaternion(arm);
    turn.setFromAxisAngle(Y, Math.atan2(-along.z, along.x));
    level.copy(turn);
    if (flat) tip.setFromAxisAngle(Z, OUTWARDS);
    else
      tip.setFromAxisAngle(
        X,
        -tipOf(tool === 'dipper' || tool === 'scoop' ? 'dipper' : 'bucket', raise),
      );
    turn.multiply(tip);
  }
  mesh.quaternion.copy(arm).invert().multiply(turn);
  mesh.position.set(0, -HAND_DROP, 0);
  if (flat) {
    other.set(BASKET_AT.x, 0, BASKET_AT.z).applyQuaternion(arm.invert().multiply(level));
    mesh.position.add(other);
  } else if (tool === 'bucket' || tool === 'empty-bucket') {
    const { x, y, from, to } = BUCKET_SIDE;
    other.set(-x, -y, 0).multiplyScalar(smoothstep(raise, from, to));
    mesh.position.add(other.applyQuaternion(mesh.quaternion));
  }
}

/** From here on, in radians, an elbow is bent: before that the arm is in the straw, or hangs. */
const BENT = 0.8;
/** An egg stands so far above the middle of the fist that has it. */
const ON_FIST = 0.055;

/** Shows `egg` upright on a fist, for as long as there is one: whoever has found it bends their arm. */
export function showEgg(egg: Object3D, right: Object3D): void {
  egg.visible = (right.parent?.rotation.x ?? 0) > BENT;
  if (!egg.visible) return;
  right.updateWorldMatrix(true, false);
  right.getWorldQuaternion(egg.quaternion).invert();
  egg.position.set(0, ON_FIST, 0).applyQuaternion(egg.quaternion);
  egg.position.y -= HAND_DROP;
}
