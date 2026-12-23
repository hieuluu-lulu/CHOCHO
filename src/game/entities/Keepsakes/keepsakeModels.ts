import {
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import type { KeepsakeId } from '../../../data/collectibles';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';

/**
 * The keepsakes: toys and odds and ends of a village childhood, about half a metre tall so that
 * they can be told apart from the camera's distance. All shapes are original and built here. The
 * origin is in the middle, and the best side faces along Z.
 */
const MODELS: Readonly<Record<KeepsakeId, () => ColoredPart[]>> = {
  'honeycomb-sandal': () => honeycombSandal(),
  'spinning-top': spinningTop,
  marbles,
  'clay-pig': clayPig,
  pinwheel,
  'star-lantern': starLantern,
  kite,
  'dough-rooster': doughRooster,
  'paper-drum': paperDrum,
  'bamboo-dragonfly': bambooDragonfly,
};

export function createKeepsakeGeometry(id: KeepsakeId): BufferGeometry {
  return mergeColoredParts(MODELS[id]());
}

const CREAM = '#FBF0D9';
const INK = '#2A1B16';
const JADE = '#3E9C7C';

/** Ellipsoid; everything rounded starts as one. */
function blob(x: number, y: number, z: number, detail = 16): SphereGeometry {
  return new SphereGeometry(1, detail, Math.ceil(detail * 0.7)).scale(x, y, z);
}

/** Surface of revolution around Y from `[radius, height]` pairs, bottom to top. */
function turned(profile: readonly (readonly [number, number])[], segments = 24): LatheGeometry {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments,
  );
}

/** A flat cut-out with softened edges, centred on the XY plane. */
function cutOut(shape: Shape, thickness: number, bevel = 0.012): BufferGeometry {
  return new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 10,
  }).translate(0, 0, -thickness / 2);
}

function polygon(points: readonly (readonly [number, number])[]): Shape {
  return new Shape(points.map(([x, y]) => new Vector2(x, y)));
}

function stick(length: number, radius = 0.014): CylinderGeometry {
  return new CylinderGeometry(radius, radius, length, 8);
}

/** The three tones of a honeycomb sandal. */
export interface SandalTones {
  readonly sole: string;
  readonly strap: string;
  readonly holes: string;
}

const SANDAL_TONES: SandalTones = { sole: '#E9A640', strap: '#F6C868', holes: '#8E5A1E' };

/**
 * A sandal of the player's, lying flat with its toes towards -Z, in tones of grey that a
 * material's colour turns into the colour of the pair being worn.
 */
export function createSandalGeometry(): BufferGeometry {
  const tones = { sole: '#D2D2D2', strap: '#FFFFFF', holes: '#7E7E7E' };
  return mergeColoredParts(honeycombSandal(tones)).rotateX(-Math.PI / 2);
}

/** Dép tổ ong: the plastic sandal everybody had, with its rows of holes. */
function honeycombSandal(tones: SandalTones = SANDAL_TONES): ColoredPart[] {
  const sole = new Shape();
  sole.moveTo(-0.075, -0.25);
  sole.bezierCurveTo(-0.11, -0.12, -0.075, -0.02, -0.105, 0.1);
  sole.bezierCurveTo(-0.13, 0.24, -0.03, 0.29, 0.03, 0.27);
  sole.bezierCurveTo(0.13, 0.23, 0.125, 0.1, 0.09, 0);
  sole.bezierCurveTo(0.065, -0.09, 0.1, -0.16, 0.075, -0.25);
  sole.bezierCurveTo(0.05, -0.31, -0.05, -0.31, -0.075, -0.25);
  const parts: ColoredPart[] = [
    { geometry: cutOut(sole, 0.045), color: tones.sole },
    {
      // The strap arches over the toes.
      geometry: new CylinderGeometry(0.125, 0.135, 0.17, 24, 1, true, -Math.PI / 2, Math.PI).scale(
        1,
        1,
        0.95,
      ),
      color: tones.strap,
      y: 0.09,
      z: 0.015,
    },
    ...[0.005, 0.175].map((y) => ({
      geometry: new TorusGeometry(0.13, 0.011, 6, 20, Math.PI)
        .rotateX(Math.PI / 2)
        .scale(1, 1, 0.95),
      color: tones.sole,
      y,
      z: 0.015,
    })),
  ];
  for (const [row, y] of [0.045, 0.09, 0.135].entries()) {
    for (const angle of row === 1 ? [-0.75, -0.25, 0.25, 0.75] : [-1, -0.5, 0, 0.5, 1]) {
      parts.push({
        geometry: new CircleGeometry(0.0155, 6).rotateY(angle),
        color: tones.holes,
        x: Math.sin(angle) * 0.1325,
        y,
        z: 0.015 + Math.cos(angle) * 0.127,
      });
    }
  }
  return parts;
}

/** Con quay: turned from wood, with painted rings and an iron tip. */
function spinningTop(): ColoredPart[] {
  return [
    {
      geometry: turned([
        [0, -0.27],
        [0.018, -0.25],
        [0.024, -0.19],
      ]),
      color: PALETTE.gateCharcoal,
    },
    {
      geometry: turned([
        [0.024, -0.2],
        [0.07, -0.16],
        [0.15, -0.06],
        [0.185, 0.02],
      ]),
      color: '#D99C5B',
    },
    {
      geometry: turned([
        [0.185, 0.018],
        [0.2, 0.045],
        [0.196, 0.075],
      ]),
      color: PALETTE.plasticRed,
    },
    {
      geometry: turned([
        [0.196, 0.073],
        [0.185, 0.105],
        [0.155, 0.13],
      ]),
      color: CREAM,
    },
    {
      geometry: turned([
        [0.155, 0.129],
        [0.1, 0.15],
        [0.045, 0.158],
      ]),
      color: PALETTE.accentTurquoise,
    },
    {
      geometry: turned([
        [0.045, 0.156],
        [0.034, 0.2],
        [0.046, 0.245],
        [0.03, 0.27],
        [0, 0.274],
      ]),
      color: '#B87A3E',
    },
  ];
}

/** Bi ve: three glass marbles with a ribbon of colour in each. */
function marbles(): ColoredPart[] {
  const marble = (
    radius: number,
    glass: string,
    ribbon: string,
    x: number,
    y: number,
    tilt: number,
  ): ColoredPart[] => [
    { geometry: blob(radius, radius, radius, 22), color: glass, x, y },
    // Two bands that cross, just proud of the glass.
    ...[0.35, 1.25].map((turn) => ({
      geometry: new TorusGeometry(radius * 0.96, radius * 0.1, 8, 30).rotateY(turn).rotateZ(tilt),
      color: ribbon,
      x,
      y,
    })),
    {
      geometry: blob(radius * 0.2, radius * 0.13, radius * 0.06, 10).rotateZ(0.7),
      color: '#FFFFFF',
      x: x - radius * 0.4,
      y: y + radius * 0.55,
      z: radius * 0.76,
    },
  ];
  return [
    ...marble(0.145, '#8FD0C4', '#E2553D', -0.14, -0.08, 0.5),
    ...marble(0.125, '#F3D27A', '#3F7FB5', 0.15, -0.1, -0.6),
    ...marble(0.115, '#C9B4E4', '#4C9A52', 0.02, 0.13, 0.15),
  ];
}

/** Lợn đất: the clay money box, painted with flowers. */
function clayPig(): ColoredPart[] {
  const red = '#D8523A';
  const dark = '#A93A28';
  const parts: ColoredPart[] = [
    { geometry: blob(0.17, 0.165, 0.22, 24), color: red },
    { geometry: blob(0.13, 0.125, 0.12, 20), color: red, y: 0.045, z: 0.185 },
    {
      geometry: new CylinderGeometry(0.056, 0.064, 0.06, 18).rotateX(Math.PI / 2),
      color: '#F0A07E',
      y: 0.025,
      z: 0.305,
    },
    // The slot for the coins.
    { geometry: blob(0.013, 0.012, 0.055, 10), color: INK, y: 0.158, z: -0.02 },
    {
      geometry: new TorusGeometry(0.032, 0.011, 6, 14, Math.PI * 1.6).rotateY(Math.PI / 2),
      color: dark,
      y: 0.05,
      z: -0.225,
    },
  ];
  for (const side of [-1, 1]) {
    parts.push(
      { geometry: blob(0.012, 0.015, 0.008, 8), color: INK, x: side * 0.022, y: 0.026, z: 0.336 },
      { geometry: blob(0.017, 0.022, 0.012, 10), color: INK, x: side * 0.063, y: 0.095, z: 0.285 },
      {
        geometry: blob(0.05, 0.062, 0.018, 12).rotateZ(side * -0.55),
        color: dark,
        x: side * 0.09,
        y: 0.16,
        z: 0.18,
      },
      { geometry: blob(0.05, 0.06, 0.05, 12), color: dark, x: side * 0.1, y: -0.145, z: 0.11 },
      { geometry: blob(0.05, 0.06, 0.05, 12), color: dark, x: side * 0.1, y: -0.145, z: -0.11 },
      // A painted flower on each flank.
      { geometry: blob(0.012, 0.02, 0.02, 10), color: PALETTE.gold, x: side * 0.167, y: 0.02 },
    );
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = (petal / 5) * Math.PI * 2;
      parts.push({
        geometry: blob(0.01, 0.021, 0.021, 8),
        color: CREAM,
        x: side * 0.161,
        y: 0.02 + Math.cos(angle) * 0.041,
        z: Math.sin(angle) * 0.041,
      });
    }
  }
  return parts;
}

/** Chong chóng: four paper blades on a bamboo stick. */
function pinwheel(): ColoredPart[] {
  const colors = [PALETTE.plasticRed, PALETTE.gold, PALETTE.accentTurquoise, PALETTE.lotusPink];
  const blade = new Shape();
  blade.moveTo(0, 0);
  blade.bezierCurveTo(0.02, 0.1, 0.08, 0.2, 0.2, 0.2);
  blade.bezierCurveTo(0.21, 0.12, 0.13, 0.02, 0, 0);
  const hub = 0.09;
  return [
    { geometry: stick(0.44), color: PALETTE.bambooOld, y: hub - 0.22, z: -0.035 },
    ...colors.map((color, index) => ({
      geometry: cutOut(blade, 0.014, 0.008)
        .rotateY(0.28)
        .rotateZ((index * Math.PI) / 2),
      color,
      y: hub,
    })),
    { geometry: blob(0.032, 0.032, 0.026, 12), color: CREAM, y: hub, z: 0.025 },
  ];
}

/** Đèn ông sao: the Mid-Autumn star in its ring, with a tassel on each side. */
function starLantern(): ColoredPart[] {
  const star = (outer: number, inner: number): Shape =>
    polygon(
      Array.from({ length: 10 }, (_, index) => {
        const angle = (index / 10) * Math.PI * 2;
        const radius = index % 2 === 0 ? outer : inner;
        return [Math.sin(angle) * radius, Math.cos(angle) * radius] as const;
      }),
    );
  const parts: ColoredPart[] = [
    { geometry: cutOut(star(0.215, 0.1), 0.035, 0.018), color: PALETTE.plasticRed, y: 0.06 },
    { geometry: cutOut(star(0.12, 0.056), 0.075, 0.012), color: '#F7C948', y: 0.06 },
    {
      geometry: new TorusGeometry(0.228, 0.013, 8, 36),
      color: JADE,
      y: 0.06,
    },
    { geometry: stick(0.18), color: PALETTE.bambooOld, y: -0.25 },
  ];
  for (const side of [-1, 1]) {
    parts.push(
      { geometry: blob(0.02, 0.02, 0.02, 10), color: '#F7C948', x: side * 0.232, y: 0.02 },
      {
        geometry: turned(
          [
            [0.03, -0.1],
            [0.022, -0.04],
            [0.008, 0],
          ],
          12,
        ),
        color: PALETTE.lotusPink,
        x: side * 0.232,
        y: 0.005,
      },
    );
  }
  return parts;
}

/** Diều giấy: a paper kite with a face and bows on its tail. */
function kite(): ColoredPart[] {
  const sail = (scale: number): Shape =>
    polygon([
      [0, 0.2 * scale],
      [0.17 * scale, 0.05 * scale],
      [0, -0.2 * scale],
      [-0.17 * scale, 0.05 * scale],
    ]);
  const parts: ColoredPart[] = [
    { geometry: cutOut(sail(1.12), 0.012), color: PALETTE.plasticBlue, y: 0.1 },
    { geometry: cutOut(sail(0.86), 0.03, 0.006), color: '#FAD766', y: 0.1 },
    { geometry: blob(0.014, 0.022, 0.012, 10), color: INK, x: -0.045, y: 0.135, z: 0.022 },
    { geometry: blob(0.014, 0.022, 0.012, 10), color: INK, x: 0.045, y: 0.135, z: 0.022 },
    {
      geometry: new TorusGeometry(0.036, 0.008, 6, 14, Math.PI).rotateZ(Math.PI),
      color: PALETTE.plasticRed,
      y: 0.092,
      z: 0.022,
    },
  ];
  for (let knot = 0; knot < 3; knot += 1) {
    const x = (knot % 2 === 0 ? 1 : -1) * 0.022;
    const y = -0.165 - knot * 0.062;
    parts.push({ geometry: blob(0.009, 0.034, 0.009, 8), color: CREAM, x: x * 0.4, y: y + 0.03 });
    for (const side of [-1, 1]) {
      parts.push({
        geometry: blob(0.03, 0.017, 0.01, 10).rotateZ(side * 0.4),
        color: knot % 2 === 0 ? PALETTE.plasticRed : JADE,
        x: x + side * 0.027,
        y,
      });
    }
  }
  return parts;
}

/** Tò he: a rooster of coloured rice dough on a stick. */
function doughRooster(): ColoredPart[] {
  const parts: ColoredPart[] = [
    { geometry: stick(0.24), color: PALETTE.bambooOld, y: -0.2 },
    { geometry: blob(0.13, 0.105, 0.085, 20), color: '#F7C948', y: -0.02 },
    {
      geometry: new CapsuleGeometry(0.05, 0.1, 6, 14).rotateZ(-0.35),
      color: '#F2A23A',
      x: 0.095,
      y: 0.075,
    },
    { geometry: blob(0.062, 0.06, 0.056, 16), color: '#F7C948', x: 0.125, y: 0.155 },
    {
      geometry: new CylinderGeometry(0, 0.022, 0.055, 10).rotateZ(-Math.PI / 2),
      color: PALETTE.warningOrange,
      x: 0.205,
      y: 0.148,
    },
    { geometry: blob(0.016, 0.028, 0.012, 10), color: PALETTE.plasticRed, x: 0.172, y: 0.105 },
  ];
  for (const [index, x] of [0.09, 0.125, 0.158].entries()) {
    parts.push({
      geometry: blob(0.023, 0.032 - Math.abs(index - 1) * 0.005, 0.018, 10),
      color: PALETTE.plasticRed,
      x,
      y: 0.218,
    });
  }
  for (const side of [-1, 1]) {
    parts.push(
      { geometry: blob(0.011, 0.013, 0.007, 8), color: INK, x: 0.146, y: 0.167, z: side * 0.05 },
      {
        geometry: blob(0.075, 0.05, 0.02, 14).rotateZ(0.25),
        color: JADE,
        x: -0.02,
        z: side * 0.083,
      },
    );
  }
  const feathers = [PALETTE.plasticRed, JADE, PALETTE.lotusPink, PALETTE.plasticBlue];
  for (const [index, color] of feathers.entries()) {
    const angle = 0.25 + index * 0.42;
    parts.push({
      geometry: blob(0.028, 0.095, 0.022, 12).translate(0, 0.095, 0).rotateZ(angle),
      color,
      x: -0.1,
      y: 0.005,
    });
  }
  return parts;
}

/** Trống bỏi: the little drum that rattles when its handle is twirled. */
function paperDrum(): ColoredPart[] {
  const parts: ColoredPart[] = [
    { geometry: stick(0.3, 0.017), color: '#B87A3E', y: -0.17 },
    {
      geometry: new CylinderGeometry(0.165, 0.165, 0.1, 30, 1, true).rotateX(Math.PI / 2),
      color: PALETTE.plasticRed,
      y: 0.08,
    },
  ];
  for (const side of [-1, 1]) {
    const facing = side === 1 ? 0 : Math.PI;
    parts.push(
      {
        geometry: new CircleGeometry(0.163, 30).rotateY(facing),
        color: CREAM,
        y: 0.08,
        z: side * 0.05,
      },
      {
        geometry: new TorusGeometry(0.163, 0.013, 8, 32),
        color: '#F7C948',
        y: 0.08,
        z: side * 0.05,
      },
      // A painted swirl on the skin.
      {
        geometry: new TorusGeometry(0.075, 0.012, 6, 26).scale(1, 1, 0.4),
        color: PALETTE.accentTurquoise,
        y: 0.08,
        z: side * 0.052,
      },
      {
        geometry: blob(0.034, 0.034, 0.008, 14),
        color: PALETTE.plasticRed,
        y: 0.08,
        z: side * 0.052,
      },
      {
        geometry: stick(0.1, 0.006).rotateZ(side * 0.7),
        color: CREAM,
        x: side * 0.2,
        y: 0.055,
      },
      { geometry: blob(0.029, 0.029, 0.029, 12), color: JADE, x: side * 0.232, y: 0.012 },
    );
  }
  return parts;
}

/** Chuồn chuồn tre: a dragonfly of split bamboo that balances on its nose. */
function bambooDragonfly(): ColoredPart[] {
  const parts: ColoredPart[] = [
    {
      geometry: new CapsuleGeometry(0.021, 0.27, 4, 12),
      color: '#E3553B',
      y: -0.1,
    },
    { geometry: blob(0.042, 0.066, 0.042, 14), color: '#C8402F', y: 0.085 },
    { geometry: blob(0.05, 0.036, 0.036, 14), color: '#F2A23A', y: 0.162 },
    {
      geometry: turned(
        [
          [0.012, 0],
          [0, 0.075],
        ],
        10,
      ),
      color: PALETTE.bambooOld,
      y: 0.185,
    },
  ];
  for (const y of [-0.03, -0.09, -0.15]) {
    parts.push({
      geometry: new TorusGeometry(0.021, 0.006, 6, 14).rotateX(Math.PI / 2),
      color: '#F7C948',
      y,
    });
  }
  for (const side of [-1, 1]) {
    parts.push(
      { geometry: blob(0.021, 0.021, 0.021, 12), color: INK, x: side * 0.04, y: 0.17, z: 0.012 },
      ...[
        { tilt: 0.22, y: 0.105, color: '#8FD0C4' },
        { tilt: -0.24, y: 0.06, color: '#F7C948' },
      ].map(({ tilt, y, color }) => ({
        geometry: blob(0.13, 0.034, 0.009, 16)
          .translate(side * 0.14, 0, 0)
          .rotateZ(side * tilt),
        color,
        y,
      })),
    );
  }
  return parts;
}
