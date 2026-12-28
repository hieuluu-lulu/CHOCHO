import {
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube, turned } from '../../world/kit/shapes';

const LEAF = { light: '#F2D9A6', shade: '#D9B978', stitch: '#C9A868' } as const;
const PEEL = { fruit: '#F28C28', light: '#F7A94A', stalk: '#5E8C3A' } as const;
const CLAY = { pot: '#B0673A', dark: '#8A4B28', lid: '#C98552' } as const;

/**
 * Nón lá: a wide cone of palm leaves with its rings, and the ribbon that holds it. Its rim lies
 * round the origin, and it opens downwards.
 */
export function createLeafHat(): ColoredPart[] {
  const parts: ColoredPart[] = [
    { geometry: new ConeGeometry(0.42, 0.27, 22, 1, true), color: LEAF.light, y: 0.135 },
    // Its underside.
    {
      geometry: new ConeGeometry(0.41, 0.255, 22, 1, true).scale(-1, 1, 1),
      color: LEAF.shade,
      y: 0.127,
    },
    {
      geometry: new TorusGeometry(0.418, 0.011, 5, 26).rotateX(Math.PI / 2),
      color: LEAF.shade,
    },
  ];
  // The rings of bamboo under the leaves show through.
  for (const share of [0.3, 0.55, 0.78])
    parts.push({
      geometry: new TorusGeometry(0.421 * (1 - share), 0.004, 3, 22).rotateX(Math.PI / 2),
      color: LEAF.stitch,
      y: 0.272 * share,
    });
  // The ribbon hangs in a loop.
  parts.push({
    geometry: tube([-0.2, 0.08, 0], [0, -0.13, 0.05], 0.009, 4),
    color: '#E0607A',
  });
  parts.push({
    geometry: tube([0, -0.13, 0.05], [0.2, 0.08, 0], 0.009, 4),
    color: '#E0607A',
  });
  return parts;
}

/** An orange with a stalk and a leaf, its middle in the origin; `radius` is the size of it. */
export function createOrange(radius: number): ColoredPart[] {
  return [
    { geometry: new SphereGeometry(radius, 12, 9).scale(1, 0.94, 1), color: PEEL.fruit },
    {
      geometry: new SphereGeometry(radius * 0.4, 7, 5).scale(1, 0.3, 1),
      color: PEEL.light,
      x: -radius * 0.42,
      y: radius * 0.72,
      z: -radius * 0.2,
    },
    {
      geometry: new CylinderGeometry(radius * 0.07, radius * 0.1, radius * 0.28, 5),
      color: PEEL.stalk,
      y: radius * 1.02,
    },
    {
      geometry: new IcosahedronGeometry(radius * 0.42, 1).scale(1, 0.12, 0.5).rotateZ(0.35),
      color: PEEL.stalk,
      x: radius * 0.42,
      y: radius * 1.12,
    },
  ];
}

/** How a pile of oranges lies in somebody's arms: to the right, up, and back from its middle. */
export const ORANGE_PILE = [
  [0, 0, 0.02],
  [-0.14, 0, 0],
  [0.14, 0, 0],
  [-0.07, 0.02, -0.13],
  [0.07, 0.02, -0.13],
  [-0.06, 0.12, -0.04],
  [0.07, 0.13, -0.05],
] as const;

/** A round basket of split bamboo with a handle, open at the top; it stands on the origin. */
export function createFruitBasket(): ColoredPart[] {
  const parts: ColoredPart[] = [
    {
      geometry: turned(
        [
          [0.0, 0.012],
          [0.15, 0.012],
          [0.2, 0.09],
          [0.235, 0.2],
          [0.22, 0.2],
          [0.185, 0.09],
          [0.0, 0.03],
        ],
        18,
      ),
      color: PALETTE.straw,
    },
  ];
  for (const [y, radius] of [
    [0.07, 0.19],
    [0.13, 0.216],
    [0.2, 0.235],
  ] as const)
    parts.push({
      geometry: new TorusGeometry(radius, 0.011, 4, 20).rotateX(Math.PI / 2),
      color: PALETTE.strawShade,
      y,
    });
  parts.push({
    geometry: new TorusGeometry(0.22, 0.013, 5, 16, Math.PI),
    color: PALETTE.bambooOld,
    y: 0.2,
  });
  return parts;
}

/** What the seller's pots hang from: the pole lies across them once they stand on the ground. */
export const TOFU_POLE = { apart: 0.62, height: 0.5 } as const;

/**
 * Gánh tàu hũ, put down: a big clay pot in its basket at one end, a box with bowls and the jug of
 * ginger syrup at the other, their cords, and the pole laid across. The ends lie along Z.
 */
export function createTofuPole(): ColoredPart[] {
  const parts: ColoredPart[] = [];
  const { apart, height } = TOFU_POLE;
  const basket = (z: number): void => {
    parts.push({
      geometry: turned(
        [
          [0, 0.01],
          [0.19, 0.01],
          [0.25, 0.13],
          [0.235, 0.14],
          [0, 0.05],
        ],
        18,
      ),
      color: PALETTE.straw,
      z,
    });
    parts.push({
      geometry: new TorusGeometry(0.245, 0.013, 4, 20).rotateX(Math.PI / 2),
      color: PALETTE.strawShade,
      y: 0.135,
      z,
    });
    for (const side of [-1, 1])
      parts.push({
        geometry: tube([side * 0.24, 0.13, z], [0, height + 0.02, z], 0.007, 4),
        color: PALETTE.strawShade,
      });
  };
  basket(-apart);
  basket(apart);
  // The pot, its lid pushed aside, and white tofu in it.
  parts.push(
    {
      geometry: turned(
        [
          [0, 0.04],
          [0.14, 0.05],
          [0.205, 0.16],
          [0.2, 0.27],
          [0.15, 0.34],
          [0.165, 0.365],
          [0.14, 0.365],
          [0.135, 0.33],
          [0, 0.325],
        ],
        20,
      ),
      color: CLAY.pot,
      z: -apart,
    },
    {
      geometry: new CylinderGeometry(0.138, 0.138, 0.012, 18),
      color: '#FFFBEF',
      y: 0.336,
      z: -apart,
    },
    {
      geometry: turned(
        [
          [0, 0.05],
          [0.03, 0.05],
          [0.025, 0.025],
          [0.15, 0.012],
          [0.155, 0],
          [0, 0],
        ],
        16,
      ).rotateX(1.15),
      color: CLAY.lid,
      x: 0.02,
      y: 0.24,
      z: -apart + 0.24,
    },
    {
      geometry: new TorusGeometry(0.2, 0.01, 4, 20).rotateX(Math.PI / 2),
      color: CLAY.dark,
      y: 0.2,
      z: -apart,
    },
  );
  // A wooden box with a stack of bowls, and the jug beside it.
  parts.push(
    {
      geometry: new CylinderGeometry(0.19, 0.17, 0.12, 4).rotateY(Math.PI / 4),
      color: PALETTE.wood,
      y: 0.1,
      z: apart,
    },
    {
      geometry: turned(
        [
          [0, 0],
          [0.055, 0.005],
          [0.075, 0.07],
          [0.05, 0.13],
          [0.035, 0.17],
          [0.045, 0.19],
          [0, 0.185],
        ],
        14,
      ),
      color: '#7C4A2C',
      x: -0.08,
      y: 0.16,
      z: apart - 0.02,
    },
  );
  for (let bowl = 0; bowl < 4; bowl += 1)
    parts.push({
      geometry: turned(
        [
          [0, 0.005],
          [0.03, 0],
          [0.068, 0.045],
          [0.06, 0.045],
          [0, 0.012],
        ],
        12,
      ),
      color: bowl % 2 ? '#9CC3D6' : PALETTE.wallWhite,
      x: 0.08,
      y: 0.16 + bowl * 0.022,
      z: apart + 0.02,
    });
  // The pole.
  parts.push(
    {
      geometry: tube([0, height - 0.02, -apart - 0.14], [0, height + 0.03, 0], 0.02, 6),
      color: PALETTE.bambooOld,
    },
    {
      geometry: tube([0, height + 0.03, 0], [0, height - 0.02, apart + 0.14], 0.02, 6),
      color: PALETTE.bambooOld,
    },
  );
  return parts;
}

/** A low plastic stool, as at every stall; `height` is that of its seat. */
export function createLowStool(height: number, color: string = PALETTE.plasticRed): ColoredPart[] {
  const parts: ColoredPart[] = [
    {
      geometry: new CylinderGeometry(0.14, 0.15, 0.03, 4).rotateY(Math.PI / 4),
      color,
      y: height - 0.015,
    },
  ];
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      parts.push({
        geometry: tube(
          [side * 0.08, height - 0.02, end * 0.08],
          [side * 0.115, 0, end * 0.115],
          0.018,
          5,
        ),
        color,
      });
  return parts;
}
