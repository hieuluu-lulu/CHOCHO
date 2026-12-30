import { BoxGeometry, CylinderGeometry, PlaneGeometry, Vector3 } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube, turned } from '../../world/kit/shapes';
import { WORKPLACE } from './craftHands';
import { CELLOPHANE, strip, type CellophaneId } from './lanternPaper';

/** What lies on the mat before somebody who makes lanterns, and what they take into their hands. */

export const RAW = ['#D9B36A', '#C99B52', '#E3C27F'] as const;
const WOOD = '#8A5A34';

/** Strips of bamboo, split and smoothed, in a loose pile; the stick for the lantern beside them. */
export function stripsPile(): ColoredPart[] {
  const [x, , z] = WORKPLACE.strips;
  return Array.from({ length: 9 }, (_, index): ColoredPart => ({
    geometry: new BoxGeometry(0.012, 0.006, 0.42 - (index % 3) * 0.05).rotateY(
      Math.sin(index * 2.4) * 0.22,
    ),
    color: RAW[index % RAW.length] ?? RAW[0],
    x: x + Math.sin(index * 5.1) * 0.05,
    y: 0.004 + Math.floor(index / 4) * 0.007,
    z: z + 0.04 + Math.cos(index * 3.7) * 0.02,
  }));
}

/** Giấy kiếng in all colours, sheet over sheet; a pair of scissors on top. */
export function sheetsPile(): ColoredPart[] {
  const [x, , z] = WORKPLACE.sheets;
  const colors: readonly CellophaneId[] = ['green', 'pink', 'gold', 'red'];
  const sheets = colors.map((id, index): ColoredPart => ({
    geometry: new PlaneGeometry(0.27, 0.21).rotateX(-Math.PI / 2).rotateY(0.35 - index * 0.24),
    color: CELLOPHANE[id].paper,
    x: x + Math.sin(index * 2) * 0.025,
    y: 0.004 + index * 0.004,
    z: z + 0.02,
  }));
  const blades = [-1, 1].flatMap((side) =>
    strip(
      [
        new Vector3(x - 0.05, 0.025, z + side * 0.012),
        new Vector3(x + 0.07, 0.025, z - side * 0.016),
      ],
      0.005,
      '#AEB6BE',
      4,
    ),
  );
  const grips = [-1, 1].map((side): ColoredPart => ({
    geometry: new CylinderGeometry(0.017, 0.017, 0.008, 8),
    color: '#C8402E',
    ...{ x: x - 0.065, y: 0.025, z: z + side * 0.018 },
  }));
  return [...sheets, ...blades, ...grips];
}

/** Paste in half a coconut, and three pots of paint. */
export function potsPile(): ColoredPart[] {
  const [x, , z] = WORKPLACE.pots;
  const pots = (['#D8312A', '#F2B01E', '#3A1420'] as const).flatMap(
    (color, index): ColoredPart[] => {
      const at = { x: x + Math.sin(index * 2.1) * 0.06, z: z + Math.cos(index * 2.1) * 0.055 };
      return [
        {
          geometry: turned(
            [
              [0, 0],
              [0.028, 0],
              [0.034, 0.045],
              [0.029, 0.045],
              [0.026, 0.03],
              [0, 0.03],
            ],
            9,
          ),
          color: '#EFE6D2',
          ...at,
        },
        { geometry: new CylinderGeometry(0.027, 0.027, 0.004, 9), color, ...at, y: 0.036 },
      ];
    },
  );
  const paste = { x: x - 0.02, z: z + 0.17 };
  return [
    ...pots,
    {
      geometry: turned(
        [
          [0, 0],
          [0.03, 0.002],
          [0.055, 0.04],
          [0.049, 0.04],
          [0.03, 0.022],
          [0, 0.02],
        ],
        10,
      ),
      color: WOOD,
      ...paste,
    },
    {
      geometry: new CylinderGeometry(0.043, 0.036, 0.006, 10),
      color: '#F4EEDC',
      ...paste,
      y: 0.03,
    },
  ];
}

/** A strip in the right fist, about to be bent round. */
export const stripInHand = (): ColoredPart[] =>
  strip(
    [new Vector3(-0.09, 0.07, -0.22), new Vector3(0, 0, 0), new Vector3(0.04, 0.05, 0.16)],
    0.01,
    RAW[2],
    5,
  );

/** The brush: its hair is what touches the paper, ahead and to the left of the fist. */
export const brushInHand = (): ColoredPart[] => [
  { geometry: tube([0.05, 0.17, 0.08], [-0.05, -0.06, -0.085], 0.0075, 6), color: RAW[0] },
  {
    geometry: tube([-0.05, -0.06, -0.085], [-0.083, -0.128, -0.133], 0.014, 7, 0.002),
    color: '#C8231F',
  },
];

/** A match, held out towards the candle. */
export const matchInHand = (): ColoredPart[] => [
  { geometry: tube([0, 0, 0], [0, 0.035, -0.12], 0.004, 4), color: '#E8CFA0' },
];
/** Where it burns, from the fist that holds it. */
export const MATCH_HEAD = { x: 0, y: 0.045, z: -0.125 } as const;
