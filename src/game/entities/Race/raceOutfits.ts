import { ConeGeometry, IcosahedronGeometry, TorusGeometry } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';
import { limb, type FigurePart } from '../Figure/figureModel';
import { HAND_DROP } from '../Player/playerRig';

/** What tells one crew from the other, and what those on the bank have in their hands. */

const { PI } = Math;
const STRAW = { over: '#F2D9A6', under: '#D9B978' } as const;

/** A band round the head, knotted behind, with both ends hanging down. */
const headband = (cloth: string): ColoredPart[] => [
  {
    geometry: new TorusGeometry(0.292, 0.03, 5, 24).rotateX(PI / 2 - 0.14).scale(1.03, 1.3, 1),
    ...{ color: cloth, y: 0.12 },
  },
  { geometry: new IcosahedronGeometry(0.045, 1), color: cloth, y: 0.09, z: 0.31 },
  ...[-1, 1].map((side) => ({
    geometry: tube([0, 0.09, 0.31], [side * 0.1, -0.12, 0.38], 0.024, 4, 0.03),
    color: cloth,
  })),
];

/** Over one shoulder and under the other arm: seen from the bank, and from behind. */
const shoulderSash = (cloth: string): ColoredPart[] => [
  {
    // Longer from the shoulder to the hip than from the chest to the back.
    geometry: new TorusGeometry(0.235, 0.032, 5, 24)
      .rotateX(PI / 2)
      .scale(1.05, 1.3, 0.79)
      .rotateZ(0.72),
    ...{ color: cloth, y: 0.17 },
  },
  {
    geometry: new TorusGeometry(0.208, 0.03, 5, 20).rotateX(PI / 2).scale(1.02, 1.3, 0.87),
    ...{ color: cloth, y: 0.045 },
  },
];

const inHand = (side: 'left' | 'right', parts: readonly ColoredPart[]): FigurePart[] =>
  limb(
    `${side}-forearm`,
    parts.map((part) => ({ ...part, y: (part.y ?? 0) - HAND_DROP })),
  );

const drumstick = (cloth: string): ColoredPart[] => [
  { geometry: tube([0, 0.05, 0.035], [0, -0.24, -0.15], 0.015, 5), color: '#C98F4E' },
  { geometry: new IcosahedronGeometry(0.032, 1), color: cloth, y: -0.245, z: -0.153 },
];

/** Someone of a crew: at a paddle, at the drum with a stick in either hand, or at the oar. */
export function crewOutfit(cloth: string, task: 'rows' | 'calls' | 'steers'): FigurePart[] {
  const sash = limb('torso', shoulderSash(cloth));
  // Whoever steers has a nón on, against the sun.
  if (task === 'steers') return sash;
  const worn = [...limb('head', headband(cloth)), ...sash];
  if (task === 'rows') return worn;
  return [...worn, ...inHand('left', drumstick(cloth)), ...inHand('right', drumstick(cloth))];
}

/** A nón whose point is towards +Z, with its brim round `x`, `y`. */
function hat(x: number, y: number, z: number): ColoredPart[] {
  const at = { x, y, z };
  return [
    {
      geometry: new ConeGeometry(0.4, 0.26, 16, 1, true).rotateX(PI / 2),
      ...at,
      color: STRAW.over,
    },
    {
      geometry: new ConeGeometry(0.39, 0.245, 16, 1, true).scale(-1, 1, 1).rotateX(PI / 2),
      ...{ ...at, color: STRAW.under },
    },
    {
      geometry: new TorusGeometry(0.398, 0.011, 4, 20),
      ...{ x, y, z: z - 0.13, color: STRAW.under },
    },
  ];
}

/** The nón in both hands, hollow side up like a bowl once the arms are held out. */
export const scoopingHat = (): FigurePart[] => inHand('right', hat(-0.2, -0.24, 0.06));
/** And in one, held by the brim. */
export const wavingHat = (): FigurePart[] => inHand('right', hat(0, -0.37, 0.12));
