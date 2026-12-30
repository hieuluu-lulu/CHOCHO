import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { HAND_DROP } from '../Player/playerRig';
import type { BoneOf } from './BoneOf';
import type { BASKET_SLOTS } from './heistBasketShape';
import { FOOT } from './sandalPairs';
import type { Side } from './sandalParts';

/**
 * Where a sandal is that somebody has hold of, and how it is turned: in the arms, over the fingers,
 * on its way to a foot and on it. Each says false for somebody whom nobody sees.
 */

const at = new Vector3();
const turned = new Quaternion();
const euler = new Euler();
const frame = new Matrix4();
const inverse = new Quaternion();
const unused = new Vector3();
const HALF = Math.PI / 2;
const AHEAD = new Vector3(0, 0, -1);

/** The middle of a fist; false for somebody who is not seen. */
export function fist(bones: BoneOf, side: Side, out: Vector3): boolean {
  const forearm = bones(side < 0 ? 'left-forearm' : 'right-forearm');
  if (!forearm) return false;
  out.set(0, -HAND_DROP, 0).applyMatrix4(forearm);
  return true;
}

/** Turns `turn`, given in the frame of a bone, into one in the world. */
function asBone(bone: Matrix4, turn: Quaternion): void {
  bone.decompose(unused, inverse, at);
  turn.premultiply(inverse);
}

/**
 * Before the chest between both hands, toes up, with the straps to the front. One pair is held side
 * by side; of two each hand has one, sole to sole.
 */
export function hug(
  bones: BoneOf,
  side: Side,
  slot: number,
  count: number,
  spot: Vector3,
  turn: Quaternion,
): boolean {
  const torso = bones('torso');
  if (!torso || !fist(bones, -1, spot) || !fist(bones, 1, at)) return false;
  spot.add(at).multiplyScalar(0.5);
  frame.copy(torso).invert();
  spot.applyMatrix4(frame);
  const alone = count < 2;
  const hand: Side = alone ? side : slot === 0 ? -1 : 1;
  // Whichever is behind shows its sole, and lies a little askew.
  const behind = !alone && side < 0;
  spot.x += hand * (alone ? 0.078 : 0.088) + (behind ? hand * 0.022 : 0);
  spot.y += behind ? 0.07 : 0.045;
  spot.z += alone ? 0.02 : behind ? 0.035 : -0.012;
  spot.applyMatrix4(torso);
  turn.setFromEuler(euler.set(behind ? HALF : -HALF, 0, behind ? 0 : Math.PI, 'ZXY'));
  turn.premultiply(turned.setFromAxisAngle(AHEAD, hand * (behind ? 0.3 : 0.12)));
  asBone(torso, turn);
  return true;
}

/** Over the fingers of either hand, by the straps, with the heel hanging down. */
export function hook(
  bones: BoneOf,
  side: Side,
  slot: number,
  spot: Vector3,
  turn: Quaternion,
): boolean {
  const forearm = bones(side < 0 ? 'left-forearm' : 'right-forearm');
  if (!forearm) return false;
  spot.set(side * slot * 0.07, -HAND_DROP - 0.03, -0.045 - slot * 0.03).applyMatrix4(forearm);
  // They hang straight down, whatever the arm does, and turn with it.
  forearm.decompose(unused, turned, at);
  euler.setFromQuaternion(turned, 'YXZ');
  turn.setFromEuler(euler.set(HALF, euler.y, slot * side * 0.3, 'YXZ'));
  spot.y -= 0.06;
  return true;
}

/** Held by the heel in the right hand, the toes ahead, on its way to the foot. */
export function inHand(bones: BoneOf, spot: Vector3, turn: Quaternion): boolean {
  const forearm = bones('right-forearm');
  const shin = bones('right-shin');
  if (!forearm || !shin) return false;
  spot.set(0, -HAND_DROP - 0.02, -0.1).applyMatrix4(forearm);
  turn.identity();
  asBone(shin, turn);
  return true;
}

export function onFoot(bones: BoneOf, spot: Vector3, turn: Quaternion): boolean {
  const shin = bones('right-shin');
  if (!shin) return false;
  spot.set(0, FOOT.sole, FOOT.middle).applyMatrix4(shin);
  turn.identity();
  asBone(shin, turn);
  return true;
}

export function inBasket(
  slot: (typeof BASKET_SLOTS)[number] | undefined,
  side: Side,
  spot: Vector3,
  turn: Quaternion,
): void {
  if (!slot) return;
  const { x, y, z, yaw, pitch, roll } = slot;
  turn.setFromEuler(euler.set(pitch, yaw + side * 0.16, roll, 'YXZ'));
  spot.set(side * 0.085, side > 0 ? 0.012 : 0, 0).applyQuaternion(turn);
  spot.x += x;
  spot.y += y;
  spot.z += z;
}
