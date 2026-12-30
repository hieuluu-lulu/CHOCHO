import { TorusGeometry, Vector3 } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import type { Point } from '../../world/kit/shapes';
import { BAMBOO, bothSides, CELLOPHANE, sheets, shining, strip } from './lanternPaper';
import { tassel, type LanternLayers } from './lanternParts';

const { cos, sin, PI } = Math;
/** From the candle to a tip, and to a corner between two of them; and how thick it is there. */
const STAR = { tip: 0.212, corner: 0.088, thick: 0.052 } as const;
/** The hoop round it, and the fringe of cut paper on that. */
const HOOP = { radius: 0.224, thread: 0.0065, cuts: 60, fringe: 0.03 } as const;
const POINTS = [0, 1, 2, 3, 4] as const;

const turnOf = (point: number): number => PI / 2 + (point / 5) * PI * 2;
const tipAt = (point: number): Point => [
  cos(turnOf(point)) * STAR.tip,
  sin(turnOf(point)) * STAR.tip,
  0,
];
/** Between this tip and the next one, on the side that looks along -Z, or behind it. */
const cornerAt = (point: number, side: -1 | 1): Point => [
  cos(turnOf(point + 0.5)) * STAR.corner,
  sin(turnOf(point + 0.5)) * STAR.corner,
  side * STAR.thick,
];

const lath = (from: Point, to: Point, radius = 0.0042): ColoredPart[] =>
  strip([new Vector3(...from), new Vector3(...to)], radius, BAMBOO);

/** Five long strips to either side, tied at the tips, and pushed apart by five short ones. */
function ribs(): ColoredPart[] {
  return [
    ...POINTS.flatMap((point) => [
      ...([-1, 1] as const).flatMap((side) => [
        ...lath(tipAt(point), cornerAt(point, side)),
        ...lath(tipAt(point), cornerAt(point - 1, side)),
        ...lath(cornerAt(point - 1, side), cornerAt(point, side), 0.0032),
      ]),
      ...lath(cornerAt(point, -1), cornerAt(point, 1), 0.0032),
    ]),
    {
      geometry: new TorusGeometry(HOOP.radius, HOOP.thread * 0.8, 4, 40),
      color: BAMBOO,
    },
  ];
}

/** Đèn ông sao: red points round a golden heart, in a hoop with a fringe. */
export function starLantern(): LanternLayers {
  const points = POINTS.flatMap((point) => {
    const [tip, onLeft, onRight] = [tipAt(point), point, point - 1];
    return [
      // To the front and to the back; and the narrow sides between those.
      [tip, cornerAt(onLeft, -1), cornerAt(onRight, -1)] as const,
      [tip, cornerAt(onRight, 1), cornerAt(onLeft, 1)] as const,
      [tip, cornerAt(onLeft, -1), cornerAt(onLeft, 1)] as const,
      [tip, cornerAt(onRight, 1), cornerAt(onRight, -1)] as const,
    ];
  });
  const heart = ([-1, 1] as const).flatMap((side) =>
    POINTS.map((point) => {
      const [a, b] = [cornerAt(point - 1, side), cornerAt(point, side)];
      const middle: Point = [0, 0, side * STAR.thick];
      return side < 0 ? ([middle, b, a] as const) : ([middle, a, b] as const);
    }),
  );
  return {
    frame: ribs(),
    paper: [
      shining(sheets(points, 5), 'red', 0.07, 0.2),
      shining(sheets(heart, 4), 'gold', 0.035, 0.13),
    ],
    paint: fringe(),
    tassels: [2, 3].flatMap((point) => {
      const [x, y] = tipAt(point);
      return tassel([x * 1.04, y * 1.04, 0], 0.13, [
        CELLOPHANE.gold.paper,
        point === 2 ? CELLOPHANE.pink.far : CELLOPHANE.green.paper,
      ]);
    }),
    ...{ top: HOOP.radius, foot: HOOP.radius + HOOP.fringe },
  };
}

/** The hoop is wound round with paper, and little points of it stand out all round. */
function fringe(): ColoredPart[] {
  const { radius, cuts, fringe: long } = HOOP;
  const colors = ['gold', 'pink', 'green'] as const;
  const bands = Array.from({ length: 15 }, (_, index): ColoredPart => {
    const arc = (PI * 2) / 15;
    return {
      geometry: new TorusGeometry(radius, HOOP.thread, 5, 4, arc).rotateZ(index * arc),
      color: CELLOPHANE[index % 2 === 0 ? 'gold' : 'green'].paper,
    };
  });
  const teeth = Array.from({ length: cuts }, (_, index) => {
    const [at, half] = [(index / cuts) * PI * 2, (PI / cuts) * 0.82];
    const spot = (angle: number, away: number): Point => [cos(angle) * away, sin(angle) * away, 0];
    const tooth = [
      spot(at - half, radius),
      spot(at + half, radius),
      spot(at, radius + long),
    ] as const;
    return { tooth, color: colors[index % colors.length] ?? 'gold' };
  });
  return [
    ...bands,
    ...colors.map((id): ColoredPart => ({
      geometry: sheets(
        bothSides(teeth.flatMap(({ tooth, color }) => (color === id ? [tooth] : []))),
        1,
      ),
      color: CELLOPHANE[id].paper,
    })),
  ];
}
