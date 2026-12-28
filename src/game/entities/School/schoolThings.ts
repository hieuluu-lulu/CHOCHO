import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  CatmullRomCurve3,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { turned } from '../Figure/figureShapes';

/** What the children have with them, each as one shape; what differs in colour is white here. */

/** How far the rope hangs out in the middle, for hands one meter apart along X. */
export const ROPE_SAG = 1;

/** A rope as it stands out while it is turned, between two hands at -0.5 and 0.5. */
export function createRope(): BufferGeometry {
  const points = Array.from({ length: 13 }, (_, index) => {
    const x = index / 12 - 0.5;
    return new Vector3(x, -ROPE_SAG * (1 - (2 * Math.abs(x)) ** 2.3), 0);
  });
  return new TubeGeometry(new CatmullRomCurve3(points), 26, 0.016, 5, false);
}

/** Cặp sách: against the back, its flap over it, with a buckle and a pocket. The straps are its own. */
export function createSatchel(): BufferGeometry {
  const parts: ColoredPart[] = [
    { geometry: new RoundedBoxGeometry(0.32, 0.28, 0.12, 2, 0.03), color: '#FFFFFF' },
    {
      geometry: new RoundedBoxGeometry(0.33, 0.17, 0.03, 2, 0.012).rotateX(-0.08),
      color: '#D8D8D8',
      y: 0.06,
      z: 0.066,
    },
    {
      geometry: new RoundedBoxGeometry(0.2, 0.09, 0.03, 2, 0.012),
      color: '#EDEDED',
      y: -0.08,
      z: 0.064,
    },
    { geometry: new BoxGeometry(0.045, 0.05, 0.014), color: '#F5D76A', y: -0.015, z: 0.084 },
    {
      geometry: new TorusGeometry(0.035, 0.009, 4, 8, Math.PI),
      color: '#C8C8C8',
      y: 0.14,
      z: 0.02,
    },
  ];
  return mergeColoredParts(parts);
}

/** Its two straps, over the shoulders and under the arms, in the measures of the back. */
export function createStraps(): BufferGeometry {
  const strap = (side: number): BufferGeometry =>
    new TubeGeometry(
      new CatmullRomCurve3(
        (
          [
            [0.1, 0.36, 0.18],
            [0.115, 0.425, 0.08],
            [0.13, 0.4, -0.08],
            [0.16, 0.27, -0.178],
            [0.205, 0.14, -0.14],
            [0.225, 0.08, 0],
            [0.14, 0.08, 0.18],
          ] as const
        ).map(([x, y, z]) => new Vector3(x * side, y, z)),
      ),
      18,
      0.017,
      4,
      false,
    );
  return mergeColoredParts([
    { geometry: strap(-1), color: '#FFFFFF' },
    { geometry: strap(1), color: '#FFFFFF' },
  ]);
}

/** An open book: the covers, and the pages that rise to the middle. Its back is towards +Y. */
export function createBook(): BufferGeometry {
  const parts = [-1, 1].flatMap((side): ColoredPart[] => [
    {
      geometry: new BoxGeometry(0.145, 0.2, 0.008).rotateY(side * 0.22),
      color: '#FFFFFF',
      x: side * 0.07,
      z: 0.005,
    },
    {
      geometry: new BoxGeometry(0.132, 0.184, 0.014).rotateY(side * 0.22),
      color: '#FFFDF4',
      x: side * 0.068,
      z: 0.016,
    },
    ...[0.05, 0.02, -0.01, -0.04].map((y) => ({
      geometry: new BoxGeometry(0.09, 0.006, 0.002).rotateY(side * 0.22),
      color: '#8E949E',
      x: side * 0.068,
      y,
      z: 0.025,
    })),
  ]);
  return mergeColoredParts(parts);
}

/** Quả cầu: a rubber foot with a ring, and a tuft of feathers that points up. */
export function createShuttlecock(): BufferGeometry {
  const feathers = ['#E8472F', '#F2C230', '#3FA36B', '#F6F2E4', '#E8472F', '#3F7FB5'];
  return mergeColoredParts([
    { geometry: new CylinderGeometry(0.045, 0.05, 0.028, 10), color: '#2E3235' },
    { geometry: new CylinderGeometry(0.03, 0.036, 0.02, 9), color: '#E0B050', y: 0.022 },
    ...feathers.map((color, index) => {
      const angle = (index / feathers.length) * Math.PI * 2;
      const feather = new BoxGeometry(0.036, 0.16, 0.007)
        .translate(0, 0.08, 0)
        .rotateX(0.3)
        .rotateY(angle);
      return { geometry: feather, color, y: 0.03 };
    }),
  ]);
}

export const MARBLE = 0.032;

/** The little hole in the ground, and the marbles that lie round it already. */
export function createMarbles(): BufferGeometry {
  const glass = (color: string, x: number, z: number): ColoredPart => ({
    geometry: new IcosahedronGeometry(MARBLE, 1),
    color,
    ...{ x, y: MARBLE, z },
  });
  return mergeColoredParts([
    {
      geometry: new CircleGeometry(0.085, 14).rotateX(-Math.PI / 2),
      color: '#4A3526',
      y: 0.012,
    },
    {
      geometry: turned(
        [
          [0.1, 0.008],
          [0.085, 0.02],
          [0.075, 0.01],
        ],
        14,
      ),
      color: '#8E5F45',
    },
    glass('#3F9BD6', 0.17, 0.05),
    glass('#E8472F', -0.12, 0.14),
    glass('#5CB85C', 0.05, -0.16),
  ]);
}

/** The one that is shot. */
export const createShooter = (): BufferGeometry =>
  mergeColoredParts([{ geometry: new IcosahedronGeometry(MARBLE * 1.15, 1), color: '#F2C230' }]);
