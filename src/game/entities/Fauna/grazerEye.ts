import type { BufferGeometry } from 'three';
import type { Point } from '../../world/kit/shapes';
import { ball, limb, smoothLimb, type Pelt } from './animalShapes';

const LASHES = '#2B1C15';

export interface EyePlace {
  /** -1 for its left one, 1 for its right one. */
  readonly side: number;
  /** Where the right one is on the head; the other is its mirror image. */
  readonly at: Point;
  /** How far aside it looks, in radians. */
  readonly gaze: number;
  readonly size: number;
  /** The skin round the eye. */
  readonly rim: string;
  readonly iris: string;
}

/**
 * The eye of a buffalo or a cow: large, dark and gentle, with a line drawn round the top of it and
 * long lashes at the corner.
 */
export function grazerEye({ side, at, gaze, size, rim, iris }: EyePlace): Pelt[] {
  const [x, y, z] = at;
  const over = (geometry: BufferGeometry, proud: number): BufferGeometry =>
    geometry
      .scale(size, size, size)
      .rotateX(0.1)
      .rotateY(-side * gaze)
      .translate(side * (x + Math.sin(gaze) * proud * size), y, z - Math.cos(gaze) * proud * size);
  /** A place on the edge, by its angle from the outer corner over the top. */
  const edge = (angle: number, reach: number): Point => [
    side * Math.cos(angle) * 0.049 * reach,
    Math.sin(angle) * 0.048 * reach,
    -0.0235 + (reach - 1) * 0.02,
  ];
  const line = smoothLimb(
    [0.05, 0.75, 1.5, 2.25, 2.95].map((angle, index) => {
      const thick = index === 4 ? 0.003 : 0.0065;
      return [...edge(angle, 1), thick, thick] as const;
    }),
    3,
    6,
  );
  const lashes = [0.2, 0.62, 1.04].map((angle): Pelt => {
    const lash = limb(
      [
        [...edge(angle, 0.98), 0.006, 0.005],
        [...edge(angle + 0.03, 1.22), 0.0042, 0.0036],
        [...edge(angle + 0.12, 1.42), 0, 0],
      ],
      5,
    );
    return { geometry: over(lash, 0), color: LASHES };
  });
  return [
    { geometry: over(ball(0.058, 0.057, 0.03, 18, 8), -0.004), color: rim },
    { geometry: over(ball(0.048, 0.047, 0.036, 18, 9), 0), color: LASHES },
    { geometry: over(ball(0.0395, 0.0385, 0.0335, 16, 8), 0.0045), color: iris },
    { geometry: over(ball(0.029, 0.031, 0.029, 14, 8), 0.0105), color: '#120B09' },
    // The sun in it, on the same side of both.
    {
      geometry: over(ball(0.0125, 0.0135, 0.006, 8, 5).translate(-0.0125, 0.016, 0), 0.036),
      color: '#FFFFFF',
    },
    {
      geometry: over(ball(0.006, 0.006, 0.005, 6, 4).translate(0.0125, -0.0145, 0), 0.0355),
      color: '#FFFFFF',
    },
    { geometry: over(line, 0), color: LASHES },
    ...lashes,
  ];
}
