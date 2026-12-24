import { PALETTE } from '../../../data/palette';
import { Facets } from '../../world/kit/facets';
import { loft } from '../../world/kit/loft';
import type { Point } from '../../world/kit/shapes';
import {
  ball,
  belly,
  COVER,
  eye,
  feather,
  hull,
  limb,
  pelts,
  type AnimalPart,
  type Pelt,
} from './animalShapes';
import { foldedWings, spreadWing } from './wings';

const FEATHERED = { cover: COVER.feathers } as const;
/** The coat that only a rooster wears; see `COATS`. */
const ROOSTER = 4;

/** Con gà: a hen with a full breast and an upright tail; a rooster has sickles over his. */
export function chicken(): readonly AnimalPart[] {
  const plumage = PALETTE.wallWhite;
  const trunk = hull(
    [
      [0.2, 0.335, 0, 0, 0],
      [0.18, 0.33, 0.034, 0.03, 0.035],
      [0.12, 0.3, 0.078, 0.056, 0.085],
      [0.04, 0.262, 0.112, 0.078, 0.112],
      [-0.05, 0.252, 0.12, 0.084, 0.124],
      [-0.12, 0.27, 0.1, 0.082, 0.118],
      [-0.17, 0.295, 0.06, 0.06, 0.075],
      [-0.19, 0.31, 0, 0, 0],
    ],
    { sides: 12 },
  );
  // Feathers of the tail, fanned upright one behind the other.
  const fan = new Facets();
  for (let index = 0; index < 7; index += 1) {
    const [side, lift] = [index % 2 === 0 ? 1 : -1, index / 6];
    const x = side * 0.012 * (1 + (index % 3));
    const quill: Point = [x * 0.5, 0.315, 0.15];
    const end: Point = [x * 1.8, 0.4 + lift * 0.09, 0.3 - lift * 0.09];
    feather(fan, quill, end, [0, 0.022, 0.02], [1, 0, 0], 0.7);
  }
  // Fluff at the hips, out of which the legs come.
  const thighs = [-1, 1].map((side): Pelt => ({
    geometry: ball(0.052, 0.062, 0.064),
    color: plumage,
    ...FEATHERED,
    feathers: [6, 10],
    x: side * 0.052,
    y: 0.18,
    z: 0.012,
  }));
  const body = pelts([
    { geometry: belly(trunk, 0.72), color: plumage, ...FEATHERED, feathers: [15, 20] },
    ...thighs,
    { geometry: fan.build(), color: PALETTE.soil },
  ]);

  const neck = hull(
    [
      [0.075, -0.05, 0.062, 0.07, 0.06],
      [0.03, 0.01, 0.06, 0.055, 0.06],
      [-0.01, 0.07, 0.042, 0.042, 0.042],
      [-0.028, 0.115, 0.036, 0.034, 0.036],
      [-0.052, 0.142, 0.038, 0.034, 0.036],
      [-0.085, 0.142, 0.03, 0.026, 0.028],
      [-0.108, 0.136, 0, 0, 0],
    ],
    { sides: 9, up: [0, 0.5, 0.86] },
  );
  const beak = hull(
    [
      [-0.09, 0.136, 0.017, 0.013, 0.012],
      [-0.12, 0.131, 0.01, 0.009, 0.008],
      [-0.146, 0.12, 0, 0, 0],
    ],
    { sides: 6 },
  );
  const comb = new Facets();
  for (let point = 0; point < 4; point += 1) {
    const z = -0.092 + point * 0.022;
    const high = [0.026, 0.036, 0.034, 0.022][point] ?? 0.02;
    for (const way of [-1, 1]) {
      comb.triangle(
        [0, 0.165, z - 0.014],
        [0, 0.166 + high, z + 0.006],
        [0, 0.165, z + 0.018],
        [way, 0.16, z],
      );
    }
  }
  const head = pelts([
    { geometry: neck, color: plumage, ...FEATHERED, feathers: [13, 14] },
    { geometry: beak, color: '#D9A441' },
    { geometry: comb.build(), color: PALETTE.paperRed },
    { geometry: ball(0.03, 0.02, 0.022, 7, 5), color: PALETTE.paperRed, y: 0.142, z: -0.074 },
    { geometry: ball(0.012, 0.024, 0.012, 6, 4), color: PALETTE.paperRed, y: 0.1, z: -0.094 },
    ...[-1, 1].flatMap((side) => eye(side, [0.028, 0.152, -0.074], 0.0105, '#2A160C')),
  ]);

  // Bare shanks with four toes, one of them behind.
  const toes = [0.55, 0, -0.55, Math.PI].map((turn): Pelt => {
    const reach = turn === Math.PI ? 0.034 : 0.062;
    const end: Point = [Math.sin(turn) * reach, -0.143, -Math.cos(turn) * reach];
    return {
      geometry: loft(
        [
          { at: [0, -0.134, 0], wide: 0.0095, up: 0.0095 },
          { at: end, wide: 0.005, up: 0.005 },
        ],
        { sides: 4 },
      ),
      color: '#D9A441',
    };
  });
  const shank = limb(
    [
      [0, 0.03, 0.004, 0.022, 0.026],
      [0, -0.02, 0, 0.011, 0.012],
      [0, -0.135, 0, 0.0085, 0.0095],
    ],
    6,
  );
  const sickles = new Facets();
  for (let index = 0; index < 6; index += 1) {
    const side = index % 2 === 0 ? 1 : -1;
    const long = 1 - index * 0.09;
    const line: readonly Point[] = [
      [side * 0.008, 0.32, 0.14],
      [side * 0.02, 0.32 + 0.17 * long, 0.2],
      [side * 0.035, 0.32 + 0.19 * long, 0.29 * long + 0.02],
      [side * 0.05, 0.32 + 0.06 * long, 0.37 * long],
    ];
    line.slice(1).forEach((to, step) => {
      const from = line[step] ?? to;
      const [thick, thin] = [0.02 - step * 0.003, step === 2 ? 0.002 : 0.017];
      for (const way of [-1, 1]) {
        sickles.quad(
          [from[0], from[1] - thick * 0.6, from[2] - thick * 0.6],
          [from[0], from[1] + thick * 0.6, from[2] + thick * 0.6],
          [to[0], to[1] + thin * 0.6, to[2] + thin * 0.6],
          [to[0], to[1] - thin * 0.6, to[2] - thin * 0.6],
          [from[0] + way, from[1], from[2]],
        );
      }
    });
  }
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: head, joints: [[0, 0.3, -0.13]] },
    {
      role: 'body',
      only: ROOSTER,
      geometry: pelts([{ geometry: sickles.build(), color: '#2C4A48' }]),
      joints: [[0, 0, 0]],
    },
    {
      role: 'leg',
      geometry: pelts([{ geometry: shank, color: '#D9A441' }, ...toes]),
      joints: [
        [-0.052, 0.155, 0.008],
        [0.052, 0.155, 0.008],
      ],
    },
    {
      role: 'fold',
      geometry: pelts(
        foldedWings(
          [
            [0.07, 0.3, -0.14, 0, 0, 0],
            [0.094, 0.295, -0.11, 0.017, 0.036, 0.046],
            [0.112, 0.284, -0.05, 0.022, 0.05, 0.062],
            [0.11, 0.278, 0.02, 0.02, 0.05, 0.056],
            [0.088, 0.284, 0.09, 0.013, 0.036, 0.036],
            [0.06, 0.296, 0.15, 0, 0, 0],
          ],
          {
            color: plumage,
            tip: '#D8CDBB',
            root: [0.122, 0.236, 0],
            end: [0.05, 0.285, 0.215],
            broad: 0.026,
          },
        ),
      ),
      joints: [[0, 0, 0]],
    },
    {
      role: 'wing',
      geometry: pelts(spreadWing(0.2, 0.15, { color: plumage, tip: '#D8CDBB', quills: 7 })),
      joints: [
        [-0.105, 0.3, -0.07],
        [0.105, 0.3, -0.07],
      ],
    },
  ];
}

/** Con vịt: a duck, low and long, with a flat bill and a curl in its tail. */
export function duck(): readonly AnimalPart[] {
  const plumage = PALETTE.cloud;
  const orange = PALETTE.warningOrange;
  const trunk = hull(
    [
      [0.27, 0.262, 0, 0, 0],
      [0.24, 0.245, 0.03, 0.02, 0.022],
      [0.17, 0.212, 0.078, 0.045, 0.07],
      [0.07, 0.185, 0.122, 0.075, 0.105],
      [-0.05, 0.178, 0.134, 0.088, 0.112],
      [-0.14, 0.188, 0.112, 0.085, 0.108],
      [-0.2, 0.205, 0.07, 0.062, 0.078],
      [-0.225, 0.215, 0, 0, 0],
    ],
    { sides: 12 },
  );
  const curl = new Facets();
  for (const side of [-1, 1]) {
    feather(curl, [side * 0.015, 0.25, 0.2], [side * 0.03, 0.29, 0.31], [0.018, 0, 0], [0, 1, 0]);
    feather(
      curl,
      [side * 0.006, 0.255, 0.21],
      [side * 0.012, 0.325, 0.23],
      [0.012, 0, 0],
      [0, 0.4, 1],
    );
  }
  const body = pelts([
    { geometry: belly(trunk, 0.8), color: plumage, ...FEATHERED, feathers: [17, 20] },
    { geometry: curl.build(), color: plumage, cover: COVER.quills },
  ]);
  const neck = hull(
    [
      [0.06, -0.05, 0.064, 0.07, 0.062],
      [0.015, 0.01, 0.05, 0.05, 0.052],
      [-0.015, 0.08, 0.036, 0.038, 0.036],
      [-0.03, 0.14, 0.036, 0.036, 0.034],
      [-0.06, 0.185, 0.044, 0.042, 0.036],
      [-0.1, 0.192, 0.042, 0.038, 0.036],
      [-0.135, 0.18, 0.026, 0.024, 0.022],
      [-0.145, 0.176, 0, 0, 0],
    ],
    { sides: 9, up: [0, 0.6, 0.8] },
  );
  const bill = hull(
    [
      [-0.118, 0.186, 0.024, 0.02, 0.014],
      [-0.15, 0.174, 0.025, 0.011, 0.011],
      [-0.19, 0.166, 0.03, 0.007, 0.009],
      [-0.212, 0.165, 0.021, 0.005, 0.006],
      [-0.219, 0.165, 0, 0, 0],
    ],
    { sides: 8 },
  );
  const head = pelts([
    { geometry: neck, color: plumage, ...FEATHERED, feathers: [15, 14] },
    { geometry: bill, color: orange },
    ...[-1, 1].flatMap((side) => eye(side, [0.036, 0.205, -0.098], 0.0115, '#1C1512')),
  ]);
  const web = new Facets();
  const [heel, middle]: readonly [Point, Point] = [
    [0, -0.066, 0.014],
    [0, -0.08, -0.07],
  ];
  for (const way of [-1, 1])
    for (const side of [-1, 1])
      web.triangle(heel, middle, [side * 0.042, -0.083, -0.054], [0, -0.08 - way, 0]);
  const shank = limb(
    [
      [0, 0.03, 0, 0.026, 0.03],
      [0, -0.012, 0, 0.013, 0.014],
      [0, -0.075, 0.006, 0.0105, 0.011],
    ],
    6,
  );
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: head, joints: [[0, 0.235, -0.165]] },
    {
      role: 'leg',
      geometry: pelts([
        { geometry: shank, color: orange },
        { geometry: web.build(), color: orange },
      ]),
      joints: [
        [-0.058, 0.09, 0.012],
        [0.058, 0.09, 0.012],
      ],
    },
    {
      role: 'fold',
      geometry: pelts(
        foldedWings(
          [
            [0.085, 0.212, -0.165, 0, 0, 0],
            [0.108, 0.212, -0.13, 0.018, 0.036, 0.05],
            [0.128, 0.204, -0.05, 0.022, 0.05, 0.062],
            [0.122, 0.206, 0.04, 0.019, 0.048, 0.052],
            [0.09, 0.222, 0.13, 0.013, 0.034, 0.034],
            [0.055, 0.238, 0.2, 0, 0, 0],
          ],
          {
            color: plumage,
            tip: PALETTE.cloudShade,
            root: [0.13, 0.168, 0.03],
            end: [0.04, 0.245, 0.265],
            broad: 0.027,
          },
        ),
      ),
      joints: [[0, 0, 0]],
    },
    {
      role: 'wing',
      geometry: pelts(
        spreadWing(0.24, 0.17, { color: plumage, tip: PALETTE.cloudShade, quills: 7 }),
      ),
      joints: [
        [-0.115, 0.232, -0.09],
        [0.115, 0.232, -0.09],
      ],
    },
  ];
}
