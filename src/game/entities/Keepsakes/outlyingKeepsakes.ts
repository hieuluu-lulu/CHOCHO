import { ConeGeometry, CylinderGeometry, Shape, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { blob, cutOut, polygon, stick, turned } from './keepsakeShapes';

/**
 * The keepsakes of the market and of the meadow by the river, built like those of the hamlet in
 * `keepsakeModels.ts`: the origin in the middle, the best side along Z.
 */

const CREAM = '#FBF0D9';
const INK = '#2A1B16';
const TIN = '#C9D2D8';

/** Mặt nạ giấy bồi: the round, laughing papier-mâché mask of the lion dance. */
export function paperMask(): ColoredPart[] {
  const pink = '#F4A98E';
  const smile = new Shape();
  smile.moveTo(-0.12, 0.03);
  smile.quadraticCurveTo(0, -0.03, 0.12, 0.03);
  smile.quadraticCurveTo(0.07, -0.1, 0, -0.1);
  smile.quadraticCurveTo(-0.07, -0.1, -0.12, 0.03);
  const parts: ColoredPart[] = [
    { geometry: blob(0.235, 0.25, 0.1, 26), color: pink },
    // Black hair round the brow, and a tuft on top.
    { geometry: blob(0.2, 0.09, 0.08, 18), color: INK, y: 0.185, z: 0.006 },
    { geometry: blob(0.05, 0.06, 0.05, 12), color: INK, y: 0.275 },
    { geometry: cutOut(smile, 0.02, 0.006), color: '#A8322A', y: -0.07, z: 0.088 },
    { geometry: blob(0.03, 0.026, 0.026, 12), color: '#EE8E72', y: 0.005, z: 0.1 },
    // A red spot between the brows, for luck.
    { geometry: blob(0.017, 0.022, 0.012, 10), color: PALETTE.plasticRed, y: 0.105, z: 0.092 },
  ];
  for (const side of [-1, 1]) {
    parts.push(
      { geometry: blob(0.05, 0.075, 0.035, 12), color: pink, x: side * 0.235, y: 0.01 },
      {
        geometry: blob(0.05, 0.043, 0.018, 12),
        color: '#E4604A',
        x: side * 0.13,
        y: -0.03,
        z: 0.08,
      },
      { geometry: blob(0.032, 0.022, 0.014, 12), color: CREAM, x: side * 0.085, y: 0.05, z: 0.092 },
      { geometry: blob(0.014, 0.017, 0.012, 10), color: INK, x: side * 0.085, y: 0.05, z: 0.1 },
      {
        geometry: new TorusGeometry(0.042, 0.009, 6, 12, Math.PI).rotateZ(side * -0.12),
        color: INK,
        x: side * 0.085,
        y: 0.077,
        z: 0.092,
      },
    );
  }
  return parts;
}

/** Tàu thủy sắt tây: the tin steamer that ran on a candle, red below and white above. */
export function tinBoat(): ColoredPart[] {
  const hull = polygon([
    [-0.25, 0.02],
    [-0.2, -0.13],
    [0.17, -0.13],
    [0.29, 0.05],
  ]);
  return [
    { geometry: cutOut(hull, 0.13, 0.022), color: PALETTE.plasticRed, y: -0.04 },
    {
      geometry: cutOut(
        polygon([
          [-0.24, 0],
          [0.26, 0],
          [0.29, 0.035],
          [-0.25, 0.035],
        ]),
        0.15,
        0.012,
      ),
      color: CREAM,
      y: -0.02,
    },
    {
      geometry: cutOut(
        polygon([
          [-0.14, 0],
          [0.1, 0],
          [0.07, 0.1],
          [-0.14, 0.1],
        ]),
        0.085,
        0.01,
      ),
      color: TIN,
      y: 0.03,
    },
    ...[-0.09, -0.02, 0.045].map((x) => ({
      geometry: new CylinderGeometry(0.017, 0.017, 0.12, 12).rotateX(Math.PI / 2),
      color: '#3F7FB5',
      x,
      y: 0.085,
    })),
    {
      geometry: turned(
        [
          [0.036, 0],
          [0.034, 0.12],
          [0.04, 0.13],
        ],
        16,
      ),
      color: PALETTE.gold,
      x: -0.05,
      y: 0.14,
    },
    {
      geometry: turned(
        [
          [0.036, 0],
          [0.036, 0.03],
        ],
        16,
      ),
      color: INK,
      x: -0.05,
      y: 0.235,
    },
    { geometry: stick(0.2, 0.007), color: TIN, x: 0.17, y: 0.1 },
    {
      geometry: cutOut(
        polygon([
          [0, 0.035],
          [-0.1, 0],
          [0, -0.035],
        ]),
        0.006,
        0.003,
      ),
      color: '#F7C948',
      x: 0.168,
      y: 0.16,
    },
  ];
}

/** Sáo trúc: a bamboo flute, tied with a red cord and its tassel. */
export function bambooFlute(): ColoredPart[] {
  const tilt = 0.62;
  const along = (distance: number, out = 0): { x: number; y: number; z: number } => ({
    x: Math.cos(tilt) * distance,
    y: Math.sin(tilt) * distance,
    z: out,
  });
  const barrel = (length: number, radius: number): CylinderGeometry =>
    new CylinderGeometry(radius, radius, length, 14).rotateZ(tilt - Math.PI / 2);
  return [
    { geometry: barrel(0.68, 0.034), color: '#D9B365' },
    ...[-0.33, -0.16, 0.12, 0.33].map((distance) => ({
      geometry: barrel(0.022, 0.038),
      color: '#8E6430',
      ...along(distance),
    })),
    // The hole to blow into, and six for the fingers.
    { geometry: blob(0.017, 0.013, 0.008, 12), color: INK, ...along(0.22, 0.032) },
    ...[-0.27, -0.22, -0.11, -0.06, 0, 0.05].map((distance) => ({
      geometry: blob(0.011, 0.011, 0.008, 10),
      color: INK,
      ...along(distance, 0.032),
    })),
    { geometry: stick(0.17, 0.006), color: PALETTE.plasticRed, x: 0.25, y: 0.08 },
    { geometry: blob(0.024, 0.024, 0.024, 12), color: '#F7C948', x: 0.25, y: -0.005 },
    { geometry: new ConeGeometry(0.034, 0.13, 10), color: PALETTE.plasticRed, x: 0.25, y: -0.085 },
  ];
}

/** Quả cầu đá: the shuttlecock kicked from foot to foot, feathers over a stack of rubber rings. */
export function shuttlecock(): ColoredPart[] {
  const feather = new Shape();
  feather.moveTo(-0.012, 0);
  feather.bezierCurveTo(-0.055, 0.1, -0.075, 0.24, 0, 0.34);
  feather.bezierCurveTo(0.075, 0.24, 0.055, 0.1, 0.012, 0);
  const colors = [PALETTE.plasticRed, CREAM, '#F7C948', CREAM, '#4C9A52', CREAM];
  return [
    ...colors.map((color, index) => ({
      geometry: cutOut(feather, 0.006, 0.003)
        .rotateX(0.42)
        .rotateY((index / colors.length) * Math.PI * 2),
      color,
      y: -0.13,
    })),
    {
      geometry: turned(
        [
          [0, -0.03],
          [0.034, -0.03],
          [0.04, 0.05],
          [0.03, 0.07],
          [0, 0.07],
        ],
        16,
      ),
      color: PALETTE.gold,
      y: -0.15,
    },
    ...[0, 1, 2, 3].map((ring) => ({
      geometry: new CylinderGeometry(0.095, 0.095, 0.017, 22),
      color: ring % 2 === 0 ? '#3A3A40' : PALETTE.plasticRed,
      y: -0.19 - ring * 0.021,
    })),
  ];
}

/** Thuyền giấy: a boat folded from a page of an exercise book, blue lines and all. */
export function paperBoat(): ColoredPart[] {
  const side = polygon([
    [-0.18, -0.13],
    [0.18, -0.13],
    [0.33, 0.05],
    [-0.33, 0.05],
  ]);
  const sail = polygon([
    [-0.17, 0],
    [0.17, 0],
    [0, 0.25],
  ]);
  const paper = '#FBF6E8';
  const parts: ColoredPart[] = [
    { geometry: cutOut(sail, 0.03, 0.006), color: paper, y: 0.01 },
    ...[0.06, 0.11, 0.16].flatMap((y) =>
      [-1, 1].map((face) => ({
        geometry: cutOut(
          polygon([
            [-0.13 * (1 - y / 0.25), 0],
            [0.13 * (1 - y / 0.25), 0],
            [0.13 * (1 - y / 0.25), 0.007],
            [-0.13 * (1 - y / 0.25), 0.007],
          ]),
          0.002,
          0.001,
        ),
        color: '#7BA7C9',
        y: y + 0.01,
        z: face * 0.022,
      })),
    ),
  ];
  for (const face of [-1, 1]) {
    parts.push(
      {
        geometry: cutOut(side, 0.008, 0.004).rotateX(face * 0.34),
        color: face > 0 ? paper : '#EDE4CC',
        y: -0.02,
        z: face * 0.052,
      },
      ...[-0.02, -0.07].map((y) => ({
        geometry: cutOut(
          polygon([
            [-0.2, y],
            [0.2, y],
            [0.2, y + 0.007],
            [-0.2, y + 0.007],
          ]),
          0.003,
          0.001,
        ).rotateX(face * 0.34),
        color: '#7BA7C9',
        y: -0.02,
        z: face * 0.06,
      })),
    );
  }
  return parts;
}

/** Quả còn: the cloth ball thrown through a ring at spring festivals, with its tail of ribbons. */
export function festivalBall(): ColoredPart[] {
  const colors = [PALETTE.plasticRed, '#F7C948', '#3E9C7C', '#D9478A', '#3F7FB5', '#F08A4B'];
  const wedge = (Math.PI * 2) / colors.length;
  const ribbon = (length: number, width: number): Shape =>
    polygon([
      [-width / 2, 0],
      [width / 2, 0],
      [width / 2, -length],
      [0, -length + width * 0.7],
      [-width / 2, -length],
    ]);
  return [
    ...colors.map((color, index) => ({
      // One gore of the ball each, stitched to the next.
      geometry: turnedWedge(0.15, index * wedge, wedge),
      color,
      y: 0.14,
    })),
    { geometry: blob(0.026, 0.026, 0.026, 12), color: CREAM, y: 0.295 },
    { geometry: new TorusGeometry(0.03, 0.007, 6, 14), color: PALETTE.plasticRed, y: 0.335 },
    { geometry: blob(0.026, 0.02, 0.026, 12), color: CREAM, y: -0.012 },
    ...colors.slice(0, 5).map((color, index) => ({
      geometry: cutOut(ribbon(0.26 + (index % 2) * 0.06, 0.036), 0.006, 0.003).rotateZ(
        (index - 2) * 0.17,
      ),
      color,
      x: (index - 2) * 0.012,
      y: -0.015,
      z: (index % 2) * 0.016 - 0.008,
    })),
  ];
}

/** A slice of a ball, from pole to pole. */
function turnedWedge(radius: number, from: number, angle: number): ReturnType<typeof turned> {
  const profile = Array.from({ length: 13 }, (_, step) => {
    const down = Math.PI - (step / 12) * Math.PI;
    return [Math.sin(down) * radius, Math.cos(down) * radius] as const;
  });
  return turned(profile, 6, from, angle);
}
