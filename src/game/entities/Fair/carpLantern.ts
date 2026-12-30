import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import type { Point } from '../../world/kit/shapes';
import { BAMBOO, bothSides, CELLOPHANE, INK, sheets, shining, strip } from './lanternPaper';
import { dab, tassel, type LanternLayers } from './lanternParts';
import { Loft, type Station } from './Loft';

const { cos, sin, PI } = Math;

/** From where the tail begins to the mouth: it leaps, with its back up in the middle. */
const BODY: readonly Station[] = [
  { y: 0.052, z: 0.212, wide: 0.012, high: 0.026 },
  { y: 0.03, z: 0.152, wide: 0.03, high: 0.048 },
  { y: 0.012, z: 0.082, wide: 0.055, high: 0.078 },
  { y: 0.002, z: 0.008, wide: 0.074, high: 0.1 },
  { y: 0, z: -0.066, wide: 0.079, high: 0.1 },
  { y: 0.004, z: -0.134, wide: 0.07, high: 0.082 },
  { y: 0.012, z: -0.19, wide: 0.05, high: 0.055 },
  { y: 0.018, z: -0.226, wide: 0.018, high: 0.02 },
];
/** So far off the paper are its ribs. */
const OFF = 0.0012;
/** Where the head begins, and its scales end. */
const GILLS = 0.7;
const SCALES = { rows: 8, from: 0.16, around: 5, long: 0.075, broad: 0.4 } as const;

/** Cá chép: a golden belly under an orange back, scales one over the other, and a wide tail. */
export function carpLantern(): LanternLayers {
  const body = new Loft(BODY);
  return {
    frame: [
      ...[0.12, 0.3, 0.46, 0.62, 0.78, 0.92].flatMap((share) =>
        strip(body.hoop(share, 16, OFF), 0.0038, BAMBOO),
      ),
      ...[PI / 2, -PI / 2, 0, PI].flatMap((angle) =>
        strip(body.lath(angle, 0, 1, 16, OFF), 0.0034, BAMBOO),
      ),
      ...finRibs(),
    ],
    paper: [
      shining(body.sheet(0, 1, -0.35, PI + 0.35, 16, 10), 'orange', 0.075, 0.215),
      shining(body.sheet(0, 1, PI + 0.35, PI * 2 - 0.35, 16, 7), 'gold', 0.07, 0.26),
      ...fins(),
    ],
    paint: [...scales(body), ...face(body)],
    tassels: [
      ...tassel([0, -0.098, 0.02], 0.12, [CELLOPHANE.gold.paper, CELLOPHANE.red.paper]),
      ...tassel([0, -0.092, -0.075], 0.1, [CELLOPHANE.gold.paper, CELLOPHANE.green.paper]),
    ],
    ...{ top: 0.155, foot: 0.125 },
  };
}

/** A fin: from where it grows out of the body to its edge, spread between its ribs. */
interface Fin {
  readonly roots: readonly Point[];
  readonly tips: readonly Point[];
}
const FINS: readonly Fin[] = [
  // The tail, in two lobes.
  {
    roots: [
      [0, 0.076, 0.205],
      [0, 0.066, 0.21],
      [0, 0.054, 0.212],
      [0, 0.042, 0.21],
      [0, 0.03, 0.205],
    ],
    tips: [
      [0.026, 0.185, 0.3],
      [0.014, 0.138, 0.345],
      [0, 0.056, 0.292],
      [-0.014, -0.02, 0.35],
      [-0.026, -0.068, 0.31],
    ],
  },
  // On its back, and under it.
  {
    roots: [
      [0, 0.092, 0.075],
      [0, 0.1, 0.035],
      [0, 0.101, -0.005],
      [0, 0.1, -0.045],
      [0, 0.092, -0.085],
    ],
    tips: [
      [0, 0.128, 0.115],
      [0, 0.158, 0.075],
      [0, 0.176, 0.03],
      [0, 0.172, -0.02],
      [0, 0.125, -0.08],
    ],
  },
  {
    roots: [
      [0, -0.032, 0.135],
      [0, -0.045, 0.105],
      [0, -0.06, 0.075],
    ],
    tips: [
      [0, -0.095, 0.168],
      [0, -0.112, 0.13],
      [0, -0.088, 0.08],
    ],
  },
  // To either side, behind the gills.
  ...([-1, 1] as const).map((side) => ({
    roots: [
      [side * 0.06, -0.05, -0.055],
      [side * 0.064, -0.045, -0.075],
      [side * 0.066, -0.036, -0.095],
    ] as const,
    tips: [
      [side * 0.118, -0.122, -0.005],
      [side * 0.15, -0.092, -0.03],
      [side * 0.142, -0.05, -0.062],
    ] as const,
  })),
];

const finRibs = (): ColoredPart[] =>
  FINS.flatMap(({ roots, tips }) => [
    ...roots.flatMap((root, index) => {
      const tip = tips[index];
      return tip ? strip([new Vector3(...root), new Vector3(...tip)], 0.0028, BAMBOO, 3) : [];
    }),
    ...strip(
      tips.map((tip) => new Vector3(...tip)),
      0.0028,
      BAMBOO,
      3,
    ),
  ]);

const fins = (): ColoredPart[] =>
  FINS.map(({ roots, tips }) => {
    const pieces = roots.slice(1).flatMap((root, index) => {
      const [before, tip, tipBefore] = [roots[index], tips[index + 1], tips[index]];
      if (!before || !tip || !tipBefore) return [];
      return [[before, tipBefore, root] as const, [root, tipBefore, tip] as const];
    });
    return shining(sheets(bothSides(pieces), 3), 'red', 0.09, 0.34);
  });

/** One over the other from the tail to the gills, each with a golden rim. */
function scales(body: Loft): ColoredPart[] {
  const { rows, from, around, long, broad } = SCALES;
  const positions: number[] = [];
  const colors: number[] = [];
  const [root, rim] = [new Color('#E2401C'), new Color('#FFD97A')];
  const spot = new Vector3();
  const put = (share: number, angle: number, lift: number, color: Color): void => {
    body.spot(share, angle, lift, spot);
    positions.push(spot.x, spot.y, spot.z);
    colors.push(color.r, color.g, color.b);
  };
  // From the head back: each lies under the one before it.
  for (let row = 0; row < rows; row += 1) {
    const share = GILLS - ((GILLS - from) * row) / (rows - 1);
    for (const side of [-1, 1])
      for (let place = 0; place < around; place += 1) {
        const up = (place - (around - 1) / 2 + (row % 2) * 0.5) * broad * 1.02;
        const angle = side > 0 ? up + 0.18 : PI - up - 0.18;
        const steps = 5;
        for (let step = 0; step < steps; step += 1) {
          // Half a circle, open towards the head; its edge stands off a little.
          const edge = (at: number): [number, number] => {
            const turn = PI / 2 + (at / steps) * PI;
            return [share + cos(turn) * long, angle + sin(turn) * broad * 0.52];
          };
          const [a, b] = [edge(step), edge(step + 1)];
          const inner = (to: [number, number]): [number, number] => [
            share + (to[0] - share) * 0.72,
            angle + (to[1] - angle) * 0.76,
          ];
          const [ia, ib] = [inner(a), inner(b)];
          put(share, angle, 0.002, root);
          put(...ia, 0.004, root);
          put(...ib, 0.004, root);
          put(...ia, 0.0045, rim);
          put(...a, 0.0065, rim);
          put(...b, 0.0065, rim);
          put(...ia, 0.0045, rim);
          put(...b, 0.0065, rim);
          put(...ib, 0.0045, rim);
        }
      }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return [{ geometry, color: '#FFFFFF' }];
}

/** Round eyes, the line of the gills, a mouth that gapes, and two pairs of whiskers. */
function face(body: Loft): ColoredPart[] {
  const parts: ColoredPart[] = [
    ...strip(body.hoop(0.985, 12, 0.004), 0.0062, CELLOPHANE.red.far, 5),
  ];
  for (const side of [-1, 1] as const) {
    const angle = side > 0 ? 0.5 : PI - 0.5;
    const eye = body.spot(0.855, angle, -0.004);
    const at = (lift: number): { x: number; y: number; z: number } => ({
      ...{ x: eye.x + side * lift, y: eye.y + lift * 0.4, z: eye.z - lift * 0.3 },
    });
    parts.push(
      { geometry: dab(0.021, 0.024, 0.024), color: CELLOPHANE.green.paper, ...at(0) },
      { geometry: dab(0.0165, 0.019, 0.019), color: '#FFFDF0', ...at(0.008) },
      { geometry: dab(0.0095, 0.012, 0.012), color: INK, ...at(0.018) },
    );
    const gill = side > 0 ? [-1.1, 1.15] : [PI + 1.1, PI - 1.15];
    parts.push(
      ...strip(
        Array.from({ length: 9 }, (_, step) => {
          const share = step / 8;
          const bow = 0.755 - sin(share * PI) * 0.045;
          return body.spot(bow, (gill[0] ?? 0) + ((gill[1] ?? 0) - (gill[0] ?? 0)) * share, 0.004);
        }),
        0.0045,
        CELLOPHANE.red.far,
      ),
    );
    for (const [out, down, back] of [
      [0.05, -0.05, 0.05],
      [0.034, -0.062, 0.02],
    ] as const) {
      const root = body.spot(0.965, side > 0 ? -0.6 : PI + 0.6);
      const bend = root.clone().add(new Vector3(side * out * 0.8, down * 0.45, -0.014));
      const end = root.clone().add(new Vector3(side * out, down, back));
      parts.push(...strip([root, bend, end], 0.0026, CELLOPHANE.red.far, 3));
    }
  }
  return parts;
}
