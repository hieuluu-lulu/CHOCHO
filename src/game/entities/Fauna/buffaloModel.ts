import { PALETTE } from '../../../data/palette';
import { loft, shaded } from '../../world/kit/loft';
import type { Point } from '../../world/kit/shapes';
import { ball, COVER, eye, hull, limb, pelts, type AnimalPart, type Pelt } from './animalShapes';

const { buffalo: HIDE, buffaloShade: SHADE } = PALETTE;
const HORN = '#4A4540';
const HOOF = '#2E2A28';
const HAIR = { cover: COVER.hair } as const;
/** Height of the hips and shoulders, and how far down the knee is from there. */
const HIP = 0.98;
const KNEE = 0.47;

/** The horns: out, back and in again, a crescent, `[x, y, z, girth]`. */
const HORN_LINE = [
  [0.09, 0.2, -0.56, 0.075],
  [0.25, 0.25, -0.55, 0.07],
  [0.45, 0.27, -0.48, 0.06],
  [0.6, 0.31, -0.33, 0.05],
  [0.67, 0.39, -0.14, 0.038],
  [0.63, 0.49, 0.03, 0.024],
  [0.54, 0.57, 0.13, 0.006],
] as const;

/** Con trâu: a water buffalo, heavy in the belly and wide in the horns, its head towards -Z. */
export function buffalo(): readonly AnimalPart[] {
  const trunk = hull(
    [
      [1.13, 1.16, 0, 0, 0],
      [1.08, 1.16, 0.15, 0.13, 0.2],
      [0.94, 1.14, 0.33, 0.27, 0.38],
      [0.7, 1.13, 0.43, 0.38, 0.45],
      [0.36, 1.08, 0.46, 0.38, 0.52],
      [-0.02, 1.05, 0.5, 0.4, 0.56],
      [-0.38, 1.07, 0.48, 0.42, 0.54],
      [-0.66, 1.12, 0.42, 0.42, 0.52],
      [-0.88, 1.13, 0.31, 0.35, 0.46],
      [-1.02, 1.1, 0.16, 0.2, 0.28],
      [-1.06, 1.08, 0, 0, 0],
    ],
    {
      sides: 14,
      // Bony hips on top of the haunches, and a ridge along the spine.
      swell: (angle, along) => {
        const top = Math.max(Math.sin(angle), 0);
        const hips = Math.exp(-(((along - 0.2) / 0.07) ** 2)) * top * Math.abs(Math.cos(angle));
        return 1 + hips * 0.26 - top * (1 - top) * 0.1;
      },
    },
  );
  const body = pelts([
    {
      // Paler where the hide is stretched and thin; the two pale bands a buffalo has at its throat.
      geometry: shaded(trunk, ({ y, z }, normal) => {
        const under = Math.max(-normal.y, 0);
        const band = z < -0.8 && y < 1 ? 0.35 * Math.max(Math.sin((y - 0.6) * 22), 0) : 0;
        const tone = 0.94 + normal.y * 0.12 + under * 0.32 + band;
        return [tone * 1.02, tone * (1 - under * 0.04), tone * (1 - under * 0.08)];
      }),
      color: HIDE,
      ...HAIR,
    },
  ]);

  // A short thick neck, and a long face that hangs forward from the brow.
  const skull = hull(
    [
      [0.24, -0.08, 0.26, 0.27, 0.38],
      [-0.04, -0.02, 0.24, 0.25, 0.36],
      [-0.28, 0.04, 0.2, 0.21, 0.29],
      [-0.46, 0.08, 0.178, 0.175, 0.23],
      [-0.6, 0.07, 0.19, 0.165, 0.22],
      [-0.74, 0, 0.17, 0.15, 0.21],
      [-0.88, -0.09, 0.132, 0.125, 0.16],
      [-1.0, -0.17, 0.126, 0.112, 0.135],
      [-1.09, -0.23, 0.118, 0.09, 0.1],
      [-1.135, -0.26, 0, 0, 0],
    ],
    { sides: 12 },
  );
  const head: Pelt[] = [
    {
      geometry: shaded(skull, ({ z, y }, normal) => {
        // A dark wet muzzle behind a pale ring, and the second band across the throat.
        if (z < -0.97) return 0.42;
        if (z < -0.86) return 1.4;
        const band = z > -0.3 && normal.y < -0.3 && y < 0 ? 0.3 * Math.sin(z * 14 + 1) : 0;
        return 0.96 + normal.y * 0.12 + Math.max(band, 0);
      }),
      color: HIDE,
      ...HAIR,
    },
  ];
  for (const side of [-1, 1]) {
    head.push(...eye(side, [0.172, 0.055, -0.68], 0.034, '#1D1613'));
    // The lid and the brow above it.
    head.push({
      geometry: ball(0.03, 0.022, 0.055, 7, 4),
      color: SHADE,
      x: side * 0.17,
      y: 0.09,
      z: -0.675,
    });
    head.push({
      geometry: ball(0.018, 0.022, 0.014, 5, 4),
      color: '#0F0C0B',
      x: side * 0.055,
      y: -0.195,
      z: -1.105,
    });
    const ear = loft(
      [
        { at: [side * 0.15, 0.1, -0.49], wide: 0.03, up: 0.03 },
        { at: [side * 0.24, 0.11, -0.46], wide: 0.085, up: 0.035 },
        { at: [side * 0.36, 0.08, -0.42], wide: 0.095, up: 0.03 },
        { at: [side * 0.47, 0.03, -0.39], wide: 0.05, up: 0.015 },
        { at: [side * 0.52, 0, -0.38], wide: 0, up: 0 },
      ],
      { sides: 7 },
    );
    head.push({
      geometry: shaded(ear, (_, { z }) => (z < 0 ? 1.25 : 0.85)),
      color: SHADE,
      ...HAIR,
    });
    const horn = loft(
      HORN_LINE.map(([x, y, z, girth]) => ({
        at: [side * x, y, z] as Point,
        wide: girth,
        up: girth * 0.72,
      })),
      { sides: 7 },
    );
    head.push({
      // Ridged near the skull, smooth and paler towards the tips.
      geometry: shaded(horn, ({ x }) => 0.8 + 0.55 * Math.min(Math.abs(x) / 0.7, 1)),
      color: HORN,
      ...HAIR,
    });
  }

  const upper = limb(
    [
      [0, 0.2, 0, 0.06, 0.12],
      [0, 0.06, 0, 0.135, 0.21],
      [0, -0.14, 0.01, 0.125, 0.17],
      [0, -0.32, 0.01, 0.092, 0.11],
      [0, -KNEE, 0, 0.076, 0.085],
      [0, -KNEE - 0.05, 0, 0.05, 0.055],
    ],
    9,
  );
  const lower = limb(
    [
      [0, 0.06, 0, 0.05, 0.055],
      [0, 0, -0.005, 0.078, 0.088],
      [0, -0.1, 0, 0.06, 0.066],
      [0, -0.28, 0, 0.052, 0.058],
      [0, -0.37, -0.005, 0.068, 0.076],
      [0, -0.425, -0.012, 0.074, 0.09],
      [0, -HIP + KNEE, -0.025, 0.084, 0.108],
      [0, -HIP + KNEE, -0.025, 0, 0],
    ],
    9,
  );
  const tail = limb(
    [
      [0, 0.03, -0.03, 0.05, 0.05],
      [0, -0.1, 0.05, 0.036, 0.036],
      [0, -0.36, 0.08, 0.024, 0.024],
      [0, -0.58, 0.08, 0.018, 0.018],
      [0, -0.64, 0.08, 0.04, 0.04],
      [0, -0.76, 0.085, 0.042, 0.042],
      [0, -0.86, 0.085, 0, 0],
    ],
    6,
  );
  const joints: readonly Point[] = [
    [-0.27, HIP, -0.62],
    [0.27, HIP, -0.62],
    [0.27, HIP, 0.72],
    [-0.27, HIP, 0.72],
  ];
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: pelts(head), joints: [[0, 1.16, -0.78]] },
    {
      role: 'tail',
      geometry: pelts([
        { geometry: shaded(tail, ({ y }) => (y < -0.6 ? 0.45 : 1)), color: SHADE, ...HAIR },
      ]),
      joints: [[0, 1.3, 1.08]],
    },
    { role: 'leg', geometry: pelts([{ geometry: upper, color: HIDE, ...HAIR }]), joints },
    {
      role: 'shin',
      knee: [0, -KNEE, 0],
      geometry: pelts([
        {
          // Pale stockings over dark hooves.
          geometry: shaded(lower, ({ y }) => (y < -0.42 ? 1 : y < -0.06 ? 3.1 : 2.4)),
          color: HOOF,
          ...HAIR,
        },
      ]),
      joints,
    },
  ];
}
