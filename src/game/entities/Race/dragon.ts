import { CatmullRomCurve3, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import type { RaceColors } from '../../../data/race';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import {
  carve,
  chisel,
  egg,
  join,
  limb,
  painted,
  type Carving,
  type Distance,
} from '../../world/kit/sculpt';
import type { Point } from '../../world/kit/shapes';

/**
 * The head and the tail of a dragon, as they are carved for the ends of a racing boat: out of one
 * piece with its neck, painted, with horns, a mane like flames and a mouth that laughs.
 */
const FINISH = { shade: '#3A1512', shine: '#FFF6DC' } as const;
const SIDES = [-1, 1] as const;

const both = (make: (side: number) => Distance): Distance => {
  const [left, right] = [make(-1), make(1)];
  return (x, y, z) => Math.min(left(x, y, z), right(x, y, z));
};
const all =
  (...shapes: readonly Distance[]): Distance =>
  (x, y, z) => {
    let nearest = Infinity;
    for (const shape of shapes) nearest = Math.min(nearest, shape(x, y, z));
    return nearest;
  };

/** Neck, skull and snout grow out of one another. */
const HEAD: Distance = (() => {
  const low = limb([0, 0.42, -3.2], [0, 0.86, -3.5], 0.17, 0.135);
  const high = limb([0, 0.86, -3.5], [0, 1.2, -3.44], 0.135, 0.13);
  const skull = egg([0, 1.29, -3.52], [0.17, 0.155, 0.19]);
  const snout = egg([0, 1.235, -3.76], [0.125, 0.09, 0.19]);
  const nostrils = both((side) => egg([side * 0.062, 1.295, -3.9], [0.052, 0.045, 0.05]));
  const cheeks = both((side) => egg([side * 0.115, 1.2, -3.55], [0.08, 0.085, 0.12]));
  const jaw = limb([0, 1.1, -3.52], [0, 1.045, -3.83], 0.085, 0.05);
  // The mouth goes back to under the eyes.
  const mouth = egg([0, 1.13, -3.86], [0.2, 0.05, 0.27]);
  return (x, y, z) => {
    let away = join(low(x, y, z), high(x, y, z), 0.1);
    away = join(away, skull(x, y, z), 0.09);
    away = join(away, snout(x, y, z), 0.08);
    away = join(away, cheeks(x, y, z), 0.05);
    away = join(away, jaw(x, y, z), 0.06);
    away = carve(away, mouth(x, y, z), 0.025);
    return join(away, nostrils(x, y, z), 0.035);
  };
})();

/** Between the horns and down the neck: flames that blow backwards. */
const MANE: Distance = all(
  ...(
    [
      [1.42, -3.44, 1.58, -3.2, 0.055],
      [1.32, -3.34, 1.42, -3.06, 0.06],
      [1.17, -3.3, 1.22, -3.0, 0.06],
      [1.0, -3.34, 1.02, -3.06, 0.055],
    ] as const
  ).map(([y, z, tipY, tipZ, thick]) => limb([0, y, z], [0, tipY, tipZ], thick, 0.012)),
  both((side) => limb([side * 0.13, 1.24, -3.42], [side * 0.3, 1.3, -3.2], 0.055, 0.012)),
  both((side) => limb([side * 0.12, 1.12, -3.42], [side * 0.27, 1.08, -3.2], 0.05, 0.012)),
);

const HORNS: Distance = both((side) => {
  const root = limb([side * 0.085, 1.4, -3.5], [side * 0.15, 1.56, -3.4], 0.036, 0.028);
  const tip = limb([side * 0.15, 1.56, -3.4], [side * 0.16, 1.7, -3.28], 0.028, 0.01);
  const tine = limb([side * 0.14, 1.53, -3.42], [side * 0.22, 1.6, -3.46], 0.02, 0.009);
  return (x, y, z) => Math.min(join(root(x, y, z), tip(x, y, z), 0.02), tine(x, y, z));
});

const BROWS: Distance = both((side) =>
  limb([side * 0.05, 1.4, -3.68], [side * 0.18, 1.43, -3.54], 0.026, 0.03),
);
const EYES: Distance = both((side) => egg([side * 0.108, 1.345, -3.655], [0.05, 0.05, 0.045]));
const PUPILS: Distance = both((side) => egg([side * 0.122, 1.348, -3.69], [0.026, 0.03, 0.022]));
const GUMS: Distance = all(
  egg([0, 1.12, -3.66], [0.075, 0.03, 0.12]),
  limb([0, 1.105, -3.66], [0, 1.1, -3.86], 0.03, 0.018),
);
const TEETH: Distance = all(
  both((side) => limb([side * 0.07, 1.19, -3.87], [side * 0.072, 1.13, -3.88], 0.016, 0.005)),
  both((side) => limb([side * 0.088, 1.185, -3.77], [side * 0.09, 1.135, -3.775], 0.014, 0.005)),
);
const BEARD: Distance = all(
  limb([0, 1.02, -3.78], [0, 0.86, -3.74], 0.038, 0.01),
  both((side) => limb([side * 0.05, 1.04, -3.72], [side * 0.075, 0.9, -3.66], 0.032, 0.01)),
);

/** A layer of either end, in the colour that a boat has for it, or in one that all of them have. */
type Paint = keyof Pick<RaceColors, 'hull' | 'scale' | 'trim'> | `#${string}`;
type Coat = readonly [distance: Distance, paint: Paint, gloss: number];

const HEAD_COATS: readonly Coat[] = [
  [HEAD, 'hull', 0.35],
  [MANE, 'scale', 0.3],
  [HORNS, 'trim', 0.4],
  [BROWS, 'trim', 0.3],
  [BEARD, 'scale', 0.2],
  [EYES, '#FFFFFF', 0.6],
  [PUPILS, '#1B1513', 0.9],
  [GUMS, '#E8574A', 0.3],
  [TEETH, '#FFFDF2', 0.4],
];

/** Both ends of a boat, before they are painted. */
export interface CarvedDragon {
  readonly head: Carving;
  readonly tail: Carving;
}

/** Takes long: whoever builds several boats has it carved once for all of them. */
export function carveDragon(): CarvedDragon {
  const layersOf = (coats: readonly Coat[]) =>
    coats.map(([distance, color, gloss]) => ({ distance, color, gloss }));
  return {
    head: chisel({
      ...{ layers: layersOf(HEAD_COATS), ...FINISH, cell: 0.024 },
      ...{ min: [-0.36, 0.34, -4.0], max: [0.36, 1.76, -2.94] },
    }),
    tail: chisel({
      ...{ layers: layersOf(TAIL_COATS), ...FINISH, cell: 0.026 },
      ...{ min: [-0.2, 0.36, 3.06], max: [0.2, 1.68, 3.94] },
    }),
  };
}

const paint = (carving: Carving, coats: readonly Coat[], colors: RaceColors): BufferGeometry =>
  painted(
    carving,
    coats.map(([, tone]) => (tone in colors ? colors[tone as keyof RaceColors] : tone)),
    FINISH,
  );

export function dragonHead(carving: Carving, colors: RaceColors): ColoredPart[] {
  const geometry = paint(carving, HEAD_COATS, colors);
  const { trim } = colors;
  // Long whiskers, which the wind of the race blows back.
  const whiskers = SIDES.map((side) => {
    const spots: readonly Point[] = [
      [side * 0.09, 1.25, -3.9],
      [side * 0.24, 1.33, -3.86],
      [side * 0.34, 1.26, -3.66],
      [side * 0.42, 1.34, -3.46],
    ];
    const curve = new CatmullRomCurve3(spots.map((spot) => new Vector3(...spot)));
    return { geometry: new TubeGeometry(curve, 10, 0.011, 5), color: trim };
  });
  return [{ geometry, color: '#FFFFFF' }, ...whiskers];
}

/** The tail goes up from the stern, and ends in three flames. */
const TAIL_COATS: readonly Coat[] = (() => {
  const low = limb([0, 0.5, 3.24], [0, 0.94, 3.62], 0.13, 0.09);
  const high = limb([0, 0.94, 3.62], [0, 1.3, 3.56], 0.09, 0.055);
  const stem: Distance = (x, y, z) => join(low(x, y, z), high(x, y, z), 0.1);
  const flames = all(
    limb([0, 1.28, 3.56], [0, 1.62, 3.38], 0.065, 0.01),
    limb([0, 1.24, 3.58], [0, 1.5, 3.66], 0.06, 0.01),
    limb([0, 1.16, 3.6], [0, 1.26, 3.86], 0.055, 0.01),
  );
  const fins = all(
    limb([0, 0.98, 3.68], [0, 1.02, 3.88], 0.045, 0.01),
    limb([0, 0.78, 3.6], [0, 0.78, 3.82], 0.045, 0.01),
  );
  return [
    [stem, 'hull', 0.35],
    [flames, 'scale', 0.3],
    [fins, 'trim', 0.3],
  ];
})();

export function dragonTail(carving: Carving, colors: RaceColors): ColoredPart[] {
  return [{ geometry: paint(carving, TAIL_COATS, colors), color: '#FFFFFF' }];
}
