import { PALETTE } from '../../../data/palette';
import { Facets } from '../../world/kit/facets';
import { shaded } from '../../world/kit/loft';
import type { Point } from '../../world/kit/shapes';
import { belly, COVER, eye, feather, hull, limb, pelts, type AnimalPart } from './animalShapes';
import { foldedWings, spreadWing } from './wings';

const FEATHERED = { cover: COVER.feathers } as const;
const LEG = '#33383B';
/** Length of the upper and of the lower part of a leg. */
const THIGH = 0.21;
const SHANK = 0.265;

/** Con cò: a white egret, its neck an S over long black legs. */
export function egret(): readonly AnimalPart[] {
  const plumage = PALETTE.cloud;
  const trunk = hull(
    [
      [0.36, 0.52, 0, 0, 0],
      [0.32, 0.525, 0.03, 0.014, 0.018],
      [0.2, 0.55, 0.068, 0.048, 0.062],
      [0.06, 0.575, 0.1, 0.085, 0.1],
      [-0.07, 0.59, 0.1, 0.094, 0.108],
      [-0.17, 0.61, 0.066, 0.07, 0.08],
      [-0.22, 0.625, 0, 0, 0],
    ],
    { sides: 10 },
  );
  // Fine plumes that hang over the back and the breast.
  const plumes = new Facets();
  for (let index = 0; index < 5; index += 1) {
    const side = (index - 2) * 0.022;
    feather(
      plumes,
      [side, 0.655, 0.06],
      [side * 2, 0.55 - Math.abs(side), 0.42],
      [0.012, 0, 0],
      [0, 1, 0],
    );
    feather(plumes, [side, 0.56, -0.19], [side * 1.4, 0.44, -0.17], [0.012, 0, 0], [0, 0, 1]);
  }
  const neck = limb(
    [
      [0, -0.06, 0.07, 0.05, 0.06],
      [0, 0, 0.005, 0.042, 0.046],
      [0, 0.06, -0.055, 0.03, 0.032],
      [0, 0.13, -0.075, 0.025, 0.026],
      [0, 0.2, -0.045, 0.023, 0.024],
      [0, 0.27, -0.015, 0.022, 0.023],
      [0, 0.335, -0.02, 0.024, 0.026],
      [0, 0.375, -0.05, 0.032, 0.034],
    ],
    8,
  );
  const skull = hull(
    [
      [0, 0.375, 0, 0, 0],
      [-0.02, 0.38, 0.028, 0.024, 0.024],
      [-0.07, 0.392, 0.034, 0.028, 0.03],
      [-0.12, 0.386, 0.024, 0.018, 0.02],
      [-0.15, 0.38, 0.014, 0.01, 0.012],
    ],
    { sides: 8 },
  );
  const bill = hull(
    [
      [-0.14, 0.381, 0.015, 0.011, 0.012],
      [-0.22, 0.372, 0.009, 0.007, 0.008],
      [-0.35, 0.355, 0, 0, 0],
    ],
    { sides: 6 },
  );
  const crest = new Facets();
  for (const side of [-1, 1])
    feather(
      crest,
      [side * 0.006, 0.405, -0.04],
      [side * 0.014, 0.35, 0.1],
      [0.006, 0, 0],
      [0, 1, 0],
    );
  const head = pelts([
    { geometry: neck, color: plumage, ...FEATHERED, feathers: [24, 9] },
    { geometry: skull, color: plumage },
    { geometry: shaded(bill, ({ z }) => (z < -0.3 ? 0.45 : 1)), color: '#E2A92F' },
    { geometry: crest.build(), color: plumage },
    ...[-1, 1].flatMap((side) => eye(side, [0.026, 0.397, -0.1], 0.0105, '#1B1B1B')),
  ]);
  const thigh = limb(
    [
      [0, 0.05, 0, 0.034, 0.04],
      [0, -0.03, 0, 0.019, 0.02],
      [0, -THIGH, 0.012, 0.0105, 0.0105],
    ],
    6,
  );
  const shank = limb(
    [
      [0, 0.012, 0, 0.012, 0.012],
      [0, 0, 0, 0.0135, 0.0135],
      [0, -0.04, 0, 0.0085, 0.0085],
      [0, -SHANK, -0.012, 0.0085, 0.0085],
    ],
    6,
  );
  const toes = [0.6, 0, -0.6, Math.PI].map((turn) => ({
    geometry: limb(
      [
        [0, -SHANK + 0.002, -0.012, 0.007, 0.007],
        [
          Math.sin(turn) * 0.07,
          -SHANK - 0.004,
          -0.012 - Math.cos(turn) * (turn === Math.PI ? 0.045 : 0.075),
          0.0035,
          0.0035,
        ],
      ],
      4,
    ),
    color: LEG,
  }));
  const joints: readonly Point[] = [
    [-0.042, THIGH + SHANK, 0.03],
    [0.042, THIGH + SHANK, 0.03],
  ];
  return [
    {
      role: 'body',
      geometry: pelts([
        { geometry: belly(trunk, 0.82), color: plumage, ...FEATHERED, feathers: [18, 17] },
        { geometry: plumes.build(), color: plumage },
      ]),
      joints: [[0, 0, 0]],
    },
    { role: 'head', geometry: head, joints: [[0, 0.63, -0.17]] },
    {
      role: 'leg',
      // Feathered down to where the bare leg begins.
      geometry: pelts([
        { geometry: shaded(thigh, ({ y }) => (y > -0.05 ? [4.5, 4.4, 4.2] : 1)), color: LEG },
      ]),
      joints,
    },
    {
      role: 'shin',
      knee: [0, -THIGH, 0.012],
      geometry: pelts([{ geometry: shank, color: LEG }, ...toes]),
      joints,
    },
    {
      role: 'fold',
      geometry: pelts(
        foldedWings(
          [
            [0.05, 0.63, -0.2, 0, 0, 0],
            [0.078, 0.622, -0.155, 0.018, 0.04, 0.055],
            [0.096, 0.6, -0.06, 0.023, 0.058, 0.075],
            [0.09, 0.58, 0.07, 0.02, 0.055, 0.062],
            [0.062, 0.562, 0.2, 0.013, 0.036, 0.036],
            [0.034, 0.545, 0.3, 0, 0, 0],
          ],
          {
            color: plumage,
            tip: PALETTE.cloudShade,
            root: [0.1, 0.53, 0.05],
            end: [0.022, 0.51, 0.42],
            broad: 0.034,
          },
        ),
      ),
      joints: [[0, 0, 0]],
    },
    {
      role: 'wing',
      geometry: pelts(
        spreadWing(0.7, 0.3, { color: plumage, tip: PALETTE.cloudShade, quills: 10 }),
      ),
      joints: [
        [-0.085, 0.645, -0.11],
        [0.085, 0.645, -0.11],
      ],
    },
  ];
}
