import { Facets } from '../../world/kit/facets';
import type { Point } from '../../world/kit/shapes';
import { ball, belly, feather, hull, pelts, type Pelt } from '../Fauna/animalShapes';
import { foldedWings, spreadWing } from '../Fauna/wings';
import { ORANGE, FEATHERED, DOWNY, tufts, eyes, birdLids, foot, both } from './birdBits';
import type { StockPart } from './stockParts';

/** Gà choai: all legs and neck, the first real feathers, and still some down on its behind. */
export function pullet(): readonly StockPart[] {
  const plumage = '#F1E6D6';
  const trunk = hull(
    [
      [0.125, 0.262, 0, 0, 0],
      [0.11, 0.256, 0.028, 0.024, 0.026],
      [0.07, 0.238, 0.055, 0.042, 0.056],
      [0.01, 0.218, 0.07, 0.052, 0.068],
      [-0.05, 0.216, 0.07, 0.056, 0.07],
      [-0.095, 0.234, 0.052, 0.052, 0.06],
      [-0.12, 0.25, 0, 0, 0],
    ],
    { sides: 11 },
  );
  const fan = new Facets();
  for (let index = 0; index < 5; index += 1) {
    const [side, lift] = [index % 2 === 0 ? 1 : -1, index / 4];
    const x = side * 0.008 * (1 + (index % 3));
    feather(
      fan,
      [x * 0.5, 0.25, 0.095],
      [x * 1.6, 0.302 + lift * 0.036, 0.168 - lift * 0.03],
      [0, 0.014, 0.013],
      [1, 0, 0],
      0.7,
    );
  }
  const thighs = [-1, 1].map((side): Pelt => ({
    geometry: ball(0.03, 0.044, 0.038, 8, 6),
    color: plumage,
    ...FEATHERED,
    feathers: [5, 8],
    x: side * 0.036,
    y: 0.158,
    z: 0.008,
  }));
  const body = pelts([
    { geometry: belly(trunk, 0.74), color: plumage, ...FEATHERED, feathers: [11, 15] },
    ...thighs,
    { geometry: fan.build(), color: '#8A6A4C', ...DOWNY },
    { geometry: ball(0.034, 0.03, 0.03, 8, 6), color: '#FFE9A8', ...DOWNY, y: 0.222, z: 0.102 },
  ]);
  const at: Point = [0.0225, 0.134, -0.052];
  const head = pelts([
    {
      geometry: hull(
        [
          [0.056, -0.03, 0, 0, 0],
          [0.044, -0.03, 0.036, 0.04, 0.036],
          [0.02, 0.008, 0.034, 0.034, 0.036],
          [-0.004, 0.062, 0.025, 0.025, 0.025],
          [-0.016, 0.104, 0.024, 0.024, 0.024],
          [-0.036, 0.126, 0.03, 0.027, 0.027],
          [-0.064, 0.126, 0.023, 0.02, 0.021],
          [-0.082, 0.121, 0, 0, 0],
        ],
        { sides: 9, up: [0, 0.5, 0.86] },
      ),
      color: plumage,
      ...FEATHERED,
      feathers: [11, 12],
    },
    {
      geometry: hull(
        [
          [-0.07, 0.122, 0.012, 0.009, 0.009],
          [-0.092, 0.118, 0.007, 0.006, 0.006],
          [-0.112, 0.11, 0, 0, 0],
        ],
        { sides: 6 },
      ),
      color: '#D9A441',
    },
    // A comb that is only a red line yet.
    { geometry: ball(0.004, 0.008, 0.019, 6, 5), color: '#D8473A', y: 0.152, z: -0.056 },
    { geometry: ball(0.007, 0.01, 0.007, 6, 4), color: '#D8473A', y: 0.1, z: -0.07 },
    ...eyes(at, 0.0088),
  ]);
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: head, joints: [[0, 0.246, -0.085]] },
    { role: 'lid', geometry: birdLids(at, 0.0088, plumage), joints: [[0, 0.246, -0.085]] },
    { role: 'leg', geometry: foot(0.135, 0.0072, '#D9A441', 0), joints: both(0.036, 0.135, 0.006) },
    {
      role: 'fold',
      geometry: pelts(
        foldedWings(
          [
            [0.045, 0.244, -0.088, 0, 0, 0],
            [0.06, 0.24, -0.068, 0.011, 0.024, 0.03],
            [0.071, 0.232, -0.026, 0.014, 0.033, 0.04],
            [0.068, 0.23, 0.022, 0.012, 0.031, 0.034],
            [0.052, 0.238, 0.066, 0, 0, 0],
          ],
          {
            color: plumage,
            tip: '#B99A78',
            root: [0.076, 0.2, 0],
            end: [0.032, 0.234, 0.132],
            broad: 0.017,
          },
        ),
      ),
      joints: [[0, 0, 0]],
    },
    {
      role: 'wing',
      geometry: pelts(spreadWing(0.13, 0.095, { color: plumage, tip: '#B99A78', quills: 6 })),
      joints: both(0.064, 0.245, -0.045),
    },
  ];
}

/** Vịt choai: long and thin in the neck, in patches of down, with wings that are only quills yet. */
export function youngDuck(): readonly StockPart[] {
  const plumage = '#F6F0DC';
  const trunk = hull(
    [
      [0.19, 0.196, 0, 0, 0],
      [0.168, 0.184, 0.024, 0.017, 0.02],
      [0.11, 0.16, 0.058, 0.036, 0.054],
      [0.035, 0.143, 0.086, 0.054, 0.074],
      [-0.045, 0.14, 0.09, 0.06, 0.076],
      [-0.105, 0.152, 0.07, 0.058, 0.07],
      [-0.14, 0.168, 0, 0, 0],
    ],
    { sides: 12 },
  );
  const body = pelts([
    { geometry: belly(trunk, 0.8), color: plumage, ...FEATHERED, feathers: [13, 16] },
    {
      geometry: tufts(
        [
          [
            [0, 0.192, 0.15],
            [0, 0.23, 0.198],
          ],
          [
            [0.014, 0.184, 0.152],
            [0.026, 0.204, 0.21],
          ],
          [
            [-0.014, 0.184, 0.152],
            [-0.026, 0.204, 0.21],
          ],
        ],
        0.014,
      ),
      color: plumage,
      ...DOWNY,
    },
    // Down that it has not lost yet: on the breast, and behind the legs.
    { geometry: ball(0.052, 0.042, 0.036, 9, 6), color: '#FFE28C', ...DOWNY, y: 0.132, z: -0.108 },
    { geometry: ball(0.046, 0.034, 0.04, 9, 6), color: '#FFE28C', ...DOWNY, y: 0.132, z: 0.112 },
  ]);
  const at: Point = [0.027, 0.168, -0.066];
  const head = pelts([
    {
      geometry: hull(
        [
          [0.054, -0.03, 0, 0, 0],
          [0.041, -0.03, 0.041, 0.046, 0.041],
          [0.012, 0.008, 0.033, 0.034, 0.036],
          [-0.008, 0.066, 0.025, 0.026, 0.025],
          [-0.018, 0.118, 0.025, 0.025, 0.024],
          [-0.04, 0.152, 0.033, 0.03, 0.027],
          [-0.07, 0.156, 0.031, 0.028, 0.027],
          [-0.098, 0.148, 0, 0, 0],
        ],
        { sides: 9, up: [0, 0.6, 0.8] },
      ),
      color: '#FBEDB6',
      ...FEATHERED,
      feathers: [12, 12],
    },
    {
      geometry: hull(
        [
          [-0.082, 0.151, 0.018, 0.014, 0.011],
          [-0.108, 0.142, 0.018, 0.008, 0.008],
          [-0.14, 0.137, 0.022, 0.005, 0.007],
          [-0.156, 0.136, 0.014, 0.004, 0.004],
          [-0.16, 0.136, 0, 0, 0],
        ],
        { sides: 8 },
      ),
      color: ORANGE,
    },
    ...eyes(at, 0.0095),
  ]);
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: head, joints: [[0, 0.176, -0.1]] },
    { role: 'lid', geometry: birdLids(at, 0.0095, '#FBEDB6'), joints: [[0, 0.176, -0.1]] },
    { role: 'leg', geometry: foot(0.082, 0.009, ORANGE, 0.058), joints: both(0.042, 0.083, 0.012) },
    {
      role: 'fold',
      geometry: pelts(
        foldedWings(
          [
            [0.058, 0.172, -0.098, 0, 0, 0],
            [0.074, 0.17, -0.074, 0.011, 0.022, 0.03],
            [0.086, 0.162, -0.024, 0.013, 0.03, 0.038],
            [0.08, 0.164, 0.034, 0.011, 0.027, 0.03],
            [0.06, 0.174, 0.082, 0, 0, 0],
          ],
          {
            color: plumage,
            tip: '#BFCBD6',
            root: [0.086, 0.138, 0.012],
            end: [0.032, 0.176, 0.142],
            broad: 0.016,
          },
        ),
      ),
      joints: [[0, 0, 0]],
    },
    {
      role: 'wing',
      geometry: pelts(spreadWing(0.14, 0.1, { color: plumage, tip: '#BFCBD6', quills: 6 })),
      joints: both(0.078, 0.176, -0.055),
    },
  ];
}
