import { CatmullRomCurve3, MathUtils, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import { carve, egg, frontOf, join, limb, sculpt, type Distance, type Layer } from './sculpt';

/** Skin with a glow of its own and a robe of gold leaf; what gathers in the folds, what shines. */
export const GILT = {
  skin: '#FBD9A6',
  robe: '#EDA82A',
  hem: '#FFE08A',
  shade: '#8A4A12',
  shine: '#FFF6CC',
} as const;

/** He looks towards -Z, so that his left, the shoulder under the robe, is towards -X. */
const SIDES = [-1, 1] as const;
const LEFT = -1;

const both = (make: (side: number) => Distance): readonly [Distance, Distance] => [
  make(SIDES[0]),
  make(SIDES[1]),
];

/** Hips, belly, chest and shoulders. */
const TRUNK: Distance = (() => {
  const hips = egg([0, 0.2, 0.09], [0.34, 0.24, 0.26]);
  const belly = egg([0, 0.48, 0.05], [0.232, 0.32, 0.182]);
  const chest = egg([0, 0.76, 0.045], [0.29, 0.21, 0.18]);
  const [leftChest, rightChest] = both((side) =>
    egg([side * 0.12, 0.79, -0.06], [0.13, 0.1, 0.08]),
  );
  const shoulders = limb([-0.27, 0.9, 0.07], [0.27, 0.9, 0.07], 0.098, 0.098);
  const [leftNape, rightNape] = both((side) =>
    limb([side * 0.06, 1.03, 0.07], [side * 0.26, 0.93, 0.07], 0.065, 0.085),
  );
  return (x, y, z) => {
    let away = join(hips(x, y, z), belly(x, y, z), 0.12);
    away = join(away, chest(x, y, z), 0.12);
    away = join(away, Math.min(leftChest(x, y, z), rightChest(x, y, z)), 0.06);
    away = join(away, shoulders(x, y, z), 0.1);
    return join(away, Math.min(leftNape(x, y, z), rightNape(x, y, z)), 0.07);
  };
})();

const [LEFT_ARM, RIGHT_ARM] = both((side) => {
  const upper = limb([side * 0.335, 0.885, 0.07], [side * 0.435, 0.5, 0.03], 0.102, 0.082);
  const fore = limb([side * 0.435, 0.49, 0.025], [side * 0.15, 0.335, -0.28], 0.08, 0.05);
  return (x, y, z) => join(upper(x, y, z), fore(x, y, z), 0.05);
});

/** Crossed in front of him, the knees far apart. */
const LEGS: Distance = (() => {
  const [leftThigh, rightThigh] = both((side) =>
    limb([side * 0.17, 0.16, 0.06], [side * 0.57, 0.13, -0.15], 0.165, 0.13),
  );
  // The right shin lies on the left one, and either foot on the other thigh.
  const leftShin = limb([-0.57, 0.12, -0.17], [0.2, 0.12, -0.31], 0.12, 0.09);
  const rightShin = limb([0.57, 0.12, -0.17], [-0.2, 0.165, -0.29], 0.12, 0.085);
  const lap = egg([0, 0.13, -0.12], [0.46, 0.14, 0.26]);
  return (x, y, z) => {
    const thighs = Math.min(leftThigh(x, y, z), rightThigh(x, y, z));
    const shins = join(leftShin(x, y, z), rightShin(x, y, z), 0.04);
    return join(join(thighs, shins, 0.06), lap(x, y, z), 0.09);
  };
})();

/** How far a spot lies beyond the seam of the robe, which runs from the neck to the right hip. */
const seam = (x: number, y: number): number => (x + 0.03) * 0.76 + (y - 0.97) * 0.65;

/** Folds: ridges at so many meters from one another, sharper on top than below. */
const fold = (at: number, apart: number): number => {
  const wave = Math.abs(Math.sin((at * Math.PI) / apart));
  return 1 - wave * wave;
};

/** What is left over of the robe lies spread on the lotus in front of him. */
const TRAIN: Distance = (x, y, z) => {
  const angle = Math.atan2(x, -z - 0.12);
  const wave = Math.cos(angle * 9);
  const reach = Math.hypot(x / 0.46, (z + 0.12) / 0.45) * (1 - wave * 0.04);
  const height = 0.026 + wave * 0.013 * Math.min(reach, 1);
  return Math.max((reach - 1) * 0.38, Math.abs(y - 0.012) - height, z + 0.1) - 0.008;
};

const ROBE: Distance = (x, y, z) => {
  const beyond = seam(x, y);
  // On the chest the folds follow the seam; on the arm they hang from it; over the legs they lie in arcs.
  // It thins out towards the seam, where the hem covers its edge.
  const thick = MathUtils.smoothstep(-beyond, 0, 0.09);
  const trunk = TRUNK(x, y, z) - (0.018 + fold(beyond + z * 0.12, 0.118) * 0.017) * thick;
  const sleeve = LEFT_ARM(x, y, z) - 0.024 - fold(y * 0.8 - x * 0.5, 0.115) * 0.015;
  const arcs = Math.hypot(x * 0.82, z - 0.24);
  const legs = LEGS(x, y, z) - 0.012 - fold(arcs, 0.12) * 0.016;
  const upper = Math.max(join(trunk, sleeve, 0.05), beyond);
  return join(join(upper, legs, 0.035), TRAIN(x, y, z), 0.02);
};

/** The border along the seam: a band of brighter gold that lies on the edge of the cloth. */
function hem(): BufferGeometry {
  const points: Vector3[] = [];
  for (let share = 0; share <= 1; share += 0.05) {
    const [x, y] = [-0.142 + share * 0.47, 1.098 - share * 0.55];
    const cloth: Distance = (px, py, pz) => TRUNK(px, py, pz) - 0.004;
    const z = frontOf(cloth, x, y, -0.5, 0.12);
    if (z < 0.11) points.push(new Vector3(x, y, z));
  }
  return new TubeGeometry(new CatmullRomCurve3(points), 26, 0.021, 6);
}

const SKIN: Distance = (x, y, z) => join(TRUNK(x, y, z), RIGHT_ARM(x, y, z), 0.045);

/** The hands in the lap, the right one in the left one, thumbs touching; and the soles, turned up. */
const HANDS: Distance = (() => {
  const parts: Distance[] = [];
  const thumbs: Distance[] = [];
  for (const side of SIDES) {
    const y = side === LEFT ? 0.292 : 0.338;
    parts.push(egg([side * 0.085, y, -0.325], [0.078, 0.027, 0.07]));
    parts.push(limb([side * 0.17, 0.335, -0.27], [side * 0.1, y, -0.32], 0.045, 0.034));
    for (let finger = 0; finger < 4; finger += 1) {
      const z = -0.272 - finger * 0.034;
      const reach = [0.085, 0.105, 0.11, 0.09][finger] ?? 0.09;
      parts.push(limb([side * 0.04, y, z], [side * -reach, y + 0.003, z - 0.004], 0.0185, 0.0145));
    }
    thumbs.push(limb([side * 0.12, 0.36, -0.29], [side * 0.012, 0.402, -0.325], 0.02, 0.0145));
  }
  return (x, y, z) => {
    let away = Infinity;
    for (const part of parts) away = join(away === Infinity ? 1 : away, part(x, y, z), 0.012);
    for (const thumb of thumbs) away = join(away, thumb(x, y, z), 0.008);
    return away;
  };
})();

const [LEFT_FOOT, RIGHT_FOOT] = both((side) => {
  const sole = limb([side * 0.17, 0.262, -0.33], [side * 0.36, 0.262, -0.235], 0.045, 0.056);
  const toes = [0, 1, 2, 3, 4].map((toe) =>
    egg(
      [side * (0.425 - toe * 0.01), 0.272, -0.165 - toe * 0.031],
      [0.036, 0.021 - toe * 0.0015, 0.018 - toe * 0.0015],
    ),
  );
  return (x, y, z) => {
    let away = sole(x, y, z);
    for (const toe of toes) away = join(away, toe(x, y, z), 0.01);
    return away;
  };
});

const [NECKLINE]: readonly [Distance] = [
  // Where the collarbones meet there is a little hollow.
  egg([0, 0.96, -0.07], [0.03, 0.02, 0.03]),
];

/** A part of a statue, carved when it is asked for, and its colour. */
export type Carving = readonly [carve: () => BufferGeometry, color: string];

/** Body, robe, hands and feet of the seated Buddha: 1 m from his seat to the shoulders. */
export function sculptBody(): readonly Carving[] {
  const finish = { shade: GILT.shade, shine: GILT.shine } as const;
  const layers: readonly Layer[] = [
    {
      distance: (x, y, z) => carve(SKIN(x, y, z), NECKLINE(x, y, z), 0.03),
      color: GILT.skin,
      gloss: 0.35,
    },
    { distance: ROBE, color: GILT.robe, gloss: 0.55 },
  ];
  const body = (): BufferGeometry =>
    sculpt({
      ...finish,
      layers,
      min: [-0.78, -0.03, -0.66],
      max: [0.78, 1.14, 0.42],
      cell: 0.0295,
      backless: true,
    });
  const small = (
    distance: Distance,
    cell: number,
    min: readonly number[],
    max: readonly number[],
  ): Carving => [
    () =>
      sculpt({
        ...finish,
        layers: [{ distance, color: GILT.skin, gloss: 0.3 }],
        min: min as [number, number, number],
        max: max as [number, number, number],
        cell,
      }),
    '#FFFFFF',
  ];
  return [
    [body, '#FFFFFF'],
    [hem, GILT.hem],
    small(HANDS, 0.0125, [-0.25, 0.23, -0.44], [0.25, 0.45, -0.2]),
    small(LEFT_FOOT, 0.0165, [-0.5, 0.16, -0.42], [-0.08, 0.36, -0.1]),
    small(RIGHT_FOOT, 0.0165, [0.08, 0.16, -0.42], [0.5, 0.36, -0.1]),
  ];
}
