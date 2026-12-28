import { BoxGeometry, IcosahedronGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { CakeStep } from '../../../data/tet';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { createRandom } from '../../../utils/createRandom';

/** How large a cake is: the side of the square, and how high it is. */
export const CAKE = { side: 0.26, height: 0.11 } as const;
const GREEN = '#4B7F36';
const LIGHT = '#6BA04A';
const STRING = '#EAD999';

/** Grains, or beans: a soft square heap that is a little uneven. */
function heap(color: string, side: number, y: number, thick: number, seed: number): ColoredPart[] {
  const random = createRandom(seed);
  return [
    { geometry: new RoundedBoxGeometry(side, thick, side, 2, thick * 0.4), color, y },
    ...Array.from({ length: 9 }, () => ({
      geometry: new IcosahedronGeometry(0.02 + random() * 0.012, 0).scale(1, 0.6, 1),
      color,
      x: (random() - 0.5) * side * 0.8,
      y: y + thick * 0.45,
      z: (random() - 0.5) * side * 0.8,
    })),
  ];
}

/** What each step adds to a cake that lies at the origin; the last two are the whole of it. */
export function cakeParts(step: CakeStep): ColoredPart[] {
  switch (step) {
    case 'leaves':
      return [0, Math.PI / 2].flatMap((yaw, index) => [
        {
          geometry: new BoxGeometry(0.22, 0.006, 0.66).rotateY(yaw + Math.PI / 4),
          color: index === 0 ? GREEN : LIGHT,
          y: 0.004 + index * 0.006,
        },
        // The rib down its middle.
        {
          geometry: new BoxGeometry(0.012, 0.004, 0.66).rotateY(yaw + Math.PI / 4),
          color: '#8DB862',
          y: 0.01 + index * 0.006,
        },
      ]);
    case 'rice':
      return heap('#FBF8EE', 0.25, 0.028, 0.03, 3);
    case 'beans':
      return heap('#F2CF58', 0.2, 0.05, 0.022, 4);
    case 'pork':
      return [-1, 1].flatMap((side) => [
        {
          geometry: new RoundedBoxGeometry(0.07, 0.03, 0.15, 2, 0.008),
          color: '#E58B84',
          ...{ x: side * 0.042, y: 0.074 },
        },
        {
          geometry: new RoundedBoxGeometry(0.018, 0.031, 0.151, 2, 0.006),
          color: '#FBE3D6',
          ...{ x: side * 0.03, y: 0.0745 },
        },
      ]);
    case 'cover':
      return [...heap('#F2CF58', 0.21, 0.088, 0.02, 5), ...heap('#FBF8EE', 0.24, 0.103, 0.024, 6)];
    case 'fold':
      return [
        {
          geometry: new RoundedBoxGeometry(CAKE.side, CAKE.height, CAKE.side, 2, 0.012),
          color: GREEN,
          y: CAKE.height / 2,
        },
        // One leaf over the other.
        {
          geometry: new BoxGeometry(CAKE.side * 0.52, 0.004, CAKE.side * 0.98),
          color: LIGHT,
          ...{ x: -0.055, y: CAKE.height + 0.001 },
        },
      ];
    case 'tie':
      return [0, Math.PI / 2].flatMap((yaw) =>
        [-1, 1].map((side) => ({
          geometry: new BoxGeometry(0.012, CAKE.height + 0.01, CAKE.side + 0.01)
            .translate(side * 0.045, CAKE.height / 2, 0)
            .rotateY(yaw),
          color: STRING,
        })),
      );
  }
}
