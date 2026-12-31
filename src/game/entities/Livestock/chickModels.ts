import type { Point } from '../../world/kit/shapes';
import { hull, pelts } from '../Fauna/animalShapes';
import {
  DOWN,
  DUCK_DOWN,
  HORN,
  ORANGE,
  DOWNY,
  downy,
  tufts,
  eyes,
  birdLids,
  stub,
  foot,
  both,
} from './birdBits';
import type { StockPart } from './stockParts';

/** Gà con: two balls of yellow down on two sticks. */
export function chick(): readonly StockPart[] {
  const body = pelts([
    {
      geometry: downy(
        [
          [0.075, 0.088, 0, 0, 0],
          [0.062, 0.084, 0.028, 0.026, 0.026],
          [0.025, 0.074, 0.052, 0.044, 0.042],
          [-0.02, 0.072, 0.055, 0.047, 0.045],
          [-0.052, 0.08, 0.036, 0.036, 0.036],
          [-0.066, 0.084, 0, 0, 0],
        ],
        12,
      ),
      color: DOWN,
      ...DOWNY,
    },
    {
      geometry: tufts(
        [
          [
            [0, 0.098, 0.058],
            [0, 0.118, 0.094],
          ],
          [
            [0.01, 0.092, 0.06],
            [0.02, 0.102, 0.094],
          ],
          [
            [-0.01, 0.092, 0.06],
            [-0.02, 0.102, 0.094],
          ],
        ],
        0.01,
      ),
      color: DOWN,
      ...DOWNY,
    },
  ]);
  const at: Point = [0.0318, 0.036, -0.034];
  const head = pelts([
    {
      geometry: downy(
        [
          [0.046, 0.012, 0, 0, 0],
          [0.034, 0.014, 0.027, 0.027, 0.032],
          [0.002, 0.026, 0.043, 0.041, 0.043],
          [-0.03, 0.028, 0.036, 0.034, 0.034],
          [-0.052, 0.026, 0, 0, 0],
        ],
        12,
      ),
      color: DOWN,
      ...DOWNY,
    },
    {
      geometry: hull(
        [
          [-0.044, 0.022, 0.011, 0.009, 0.008],
          [-0.058, 0.019, 0.006, 0.005, 0.005],
          [-0.067, 0.015, 0, 0, 0],
        ],
        { sides: 6 },
      ),
      color: HORN,
    },
    {
      geometry: tufts(
        [
          [
            [0, 0.064, 0.002],
            [0.004, 0.086, 0.014],
          ],
          [
            [0.006, 0.063, 0.006],
            [0.018, 0.08, 0.018],
          ],
          [
            [-0.006, 0.063, 0.006],
            [-0.014, 0.079, 0.02],
          ],
        ],
        0.0055,
      ),
      color: DOWN,
      ...DOWNY,
    },
    ...eyes(at, 0.0088),
  ]);
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: head, joints: [[0, 0.104, -0.04]] },
    { role: 'lid', geometry: birdLids(at, 0.0088, DOWN), joints: [[0, 0.104, -0.04]] },
    { role: 'stub', geometry: stub(0.05, 0.022, '#F2B52E'), joints: both(0.052, 0.082, -0.018) },
    { role: 'leg', geometry: foot(0.042, 0.0045, HORN, 0), joints: both(0.022, 0.042, 0.004) },
  ];
}

/** Vịt con: longer than a chick and lower, with a flat bill, and feet that are too large for it. */
export function duckling(): readonly StockPart[] {
  const body = pelts([
    {
      geometry: downy(
        [
          [0.098, 0.092, 0, 0, 0],
          [0.08, 0.084, 0.024, 0.02, 0.022],
          [0.035, 0.068, 0.05, 0.037, 0.04],
          [-0.02, 0.064, 0.057, 0.041, 0.042],
          [-0.062, 0.072, 0.042, 0.037, 0.038],
          [-0.082, 0.08, 0, 0, 0],
        ],
        12,
      ),
      color: DUCK_DOWN,
      ...DOWNY,
    },
    {
      geometry: tufts(
        [
          [
            [0, 0.094, 0.078],
            [0, 0.122, 0.106],
          ],
          [
            [0.008, 0.09, 0.08],
            [0.018, 0.108, 0.112],
          ],
          [
            [-0.008, 0.09, 0.08],
            [-0.018, 0.108, 0.112],
          ],
        ],
        0.0095,
      ),
      color: '#E9B850',
      ...DOWNY,
    },
  ]);
  const at: Point = [0.0325, 0.048, -0.034];
  const head = pelts([
    {
      geometry: downy(
        [
          [0.04, -0.012, 0, 0, 0],
          [0.032, -0.004, 0.028, 0.026, 0.034],
          [0.012, 0.022, 0.036, 0.038, 0.036],
          [-0.016, 0.038, 0.042, 0.037, 0.039],
          [-0.044, 0.036, 0.029, 0.027, 0.027],
          [-0.056, 0.034, 0, 0, 0],
        ],
        12,
      ),
      color: DUCK_DOWN,
      ...DOWNY,
    },
    {
      geometry: hull(
        [
          [-0.046, 0.032, 0.015, 0.011, 0.009],
          [-0.062, 0.026, 0.015, 0.006, 0.006],
          [-0.077, 0.0245, 0.018, 0.004, 0.005],
          [-0.086, 0.0245, 0.011, 0.003, 0.003],
          [-0.089, 0.0245, 0, 0, 0],
        ],
        { sides: 8 },
      ),
      color: ORANGE,
    },
    ...eyes(at, 0.0094),
  ]);
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: head, joints: [[0, 0.092, -0.05]] },
    { role: 'lid', geometry: birdLids(at, 0.0094, DUCK_DOWN), joints: [[0, 0.092, -0.05]] },
    { role: 'stub', geometry: stub(0.056, 0.019, '#EDB73E'), joints: both(0.054, 0.074, -0.022) },
    {
      role: 'leg',
      geometry: foot(0.036, 0.0052, ORANGE, 0.036),
      joints: both(0.026, 0.037, 0.006),
    },
  ];
}
