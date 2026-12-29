import { ConeGeometry, CylinderGeometry, Quaternion, Vector3 } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';

const BAMBOO = '#C79A52';
const TWIGS = ['#A8763A', '#C9974F', '#8C5F2E', '#DDB26A'] as const;
const CORD = '#B5402E';

/**
 * Which way a broom points from the right hand, in the forearm's own coordinates, so that it comes
 * down to the ground in front while both hands are on it: the pose `sweep` and this go together.
 */
export const BROOM_DOWN = new Vector3(0.488, -0.713, 0.504).normalize();
/** From the right hand to the tips of the twigs, and up to the end of the handle. */
const [TO_GROUND, ABOVE] = [0.7, 0.4];

/**
 * Chổi tre: a long broom for the court. A bamboo handle, and round its end a bundle of thin twigs
 * that is bound twice and spreads from there. The right hand is at the origin.
 */
export function createBroom(): ColoredPart[] {
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), BROOM_DOWN);
  const parts: ColoredPart[] = [];
  const add = (geometry: ConeGeometry | CylinderGeometry, color: string): void => {
    parts.push({ geometry: geometry.applyQuaternion(turn), color });
  };
  const handle = ABOVE + TO_GROUND - 0.3;
  add(new CylinderGeometry(0.0135, 0.0155, handle, 6).translate(0, ABOVE - handle / 2, 0), BAMBOO);
  // The bundle: tight where it is bound, wide and thin where it sweeps.
  add(new CylinderGeometry(0.026, 0.036, 0.13, 8).translate(0, -0.335, 0), TWIGS[2]);
  add(new CylinderGeometry(0.036, 0.09, 0.24, 9, 1, true).translate(0, -0.52, 0), TWIGS[0]);
  for (const [at, reach] of [
    [-0.3, 0.032],
    [-0.385, 0.041],
  ] as const)
    add(new CylinderGeometry(reach, reach, 0.022, 8).translate(0, at, 0), CORD);
  const count = 17;
  for (let twig = 0; twig < count; twig += 1) {
    const angle = twig * 2.4;
    const out = Math.sqrt((twig + 0.5) / count);
    const long = 0.32 - (twig % 4) * 0.022;
    // Hung from the binding, the tips apart; those on the outside a little shorter.
    const spike = new ConeGeometry(0.0135, long, 3)
      .rotateX(Math.PI)
      .translate(0, -long / 2, 0)
      .rotateX(out * 0.36)
      .rotateY(angle)
      .translate(Math.sin(angle) * out * -0.02, -0.385, Math.cos(angle) * out * -0.02);
    add(spike, TWIGS[twig % TWIGS.length] ?? TWIGS[0]);
  }
  return parts;
}
