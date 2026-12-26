import {
  CylinderGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';

/** The basket that the litter lies in, and later one alone: so wide, and its straw so high. */
export const NEST = { radius: 0.56, straw: 0.05, rim: 0.13 } as const;
export const BOWL = { radius: 0.12, height: 0.075 } as const;

const STRAW = ['#E3C36F', '#D2AC55', '#EBD28C'] as const;

/** A flat round basket of woven bamboo, lined with straw. */
export function createNestGeometry(): BufferGeometry {
  const { radius, straw, rim } = NEST;
  const random = createRandom(12);
  const wall = [
    new Vector2(radius - 0.1, 0.004),
    new Vector2(radius - 0.02, 0.05),
    new Vector2(radius, rim),
    new Vector2(radius - 0.03, rim),
    new Vector2(radius - 0.06, 0.05),
  ];
  const parts: ColoredPart[] = [
    { geometry: new LatheGeometry(wall, 22), color: PALETTE.bambooOld },
    {
      geometry: new CylinderGeometry(radius - 0.05, radius - 0.1, straw, 18),
      color: STRAW[1],
      y: straw / 2,
    },
    {
      geometry: new TorusGeometry(radius - 0.012, 0.018, 6, 24).rotateX(Math.PI / 2),
      color: PALETTE.woodDark,
      y: rim,
    },
  ];
  // Straw does not lie flat: a few wisps of it, crosswise.
  for (let index = 0; index < 22; index += 1) {
    const angle = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * (radius - 0.16);
    parts.push({
      geometry: new IcosahedronGeometry(1, 0)
        .scale(0.09 + random() * 0.05, 0.008, 0.011)
        .rotateZ((random() - 0.5) * 0.3)
        .rotateY(random() * Math.PI),
      color: STRAW[index % STRAW.length] ?? STRAW[0],
      x: Math.cos(angle) * away,
      y: straw + 0.006,
      z: Math.sin(angle) * away,
    });
  }
  return mergeColoredParts(parts);
}

/** A clay bowl. */
export function createBowlGeometry(): BufferGeometry {
  const { radius, height } = BOWL;
  const wall = [
    new Vector2(0, 0.012),
    new Vector2(radius * 0.62, 0),
    new Vector2(radius, height),
    new Vector2(radius - 0.018, height),
    new Vector2(radius * 0.55, 0.02),
    new Vector2(0, 0.02),
  ];
  return mergeColoredParts([{ geometry: new LatheGeometry(wall, 16), color: PALETTE.brick }]);
}

/** What is in it: rice with a bit of fish. */
export function createMealGeometry(): BufferGeometry {
  const { radius, height } = BOWL;
  const parts: ColoredPart[] = [
    {
      geometry: new IcosahedronGeometry(1, 1).scale(radius * 0.82, 0.03, radius * 0.82),
      color: '#FBF6E8',
      y: height - 0.016,
    },
  ];
  for (const [x, z, turn] of [
    [0.03, 0.02, 0.4],
    [-0.035, 0.03, 1.7],
    [0, -0.04, 2.8],
  ] as const)
    parts.push({
      geometry: new IcosahedronGeometry(1, 0).scale(0.028, 0.01, 0.013).rotateY(turn),
      color: '#C98A4C',
      x,
      y: height + 0.012,
      z,
    });
  return mergeColoredParts(parts);
}
