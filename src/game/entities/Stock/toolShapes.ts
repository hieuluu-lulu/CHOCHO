import {
  BoxGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { basket, basketRim } from '../../world/kit/basketWork';
import { shaded } from '../../world/kit/loft';
import { tube, turned, type Point } from '../../world/kit/shapes';

/**
 * What one has in one's hands for the animals behind the house. A hand is at the origin of each of
 * them: they hang from it, or stick out of it to the front, which is -Z. In meters.
 */

/** Cám: bran, cooked with the leaves of sweet potatoes. */
export const BRAN = '#C9A05C';
const BRAN_DARK = '#A97F42';
export const GRAIN = '#F0D98A';
export const EGG_SHELL = '#F3E3CB';
export const DUCK_EGG = '#DCE6DF';

/** The bucket: from its bail, in the hand, to its foot; and how wide it is there and at its rim. */
export const BUCKET = { drop: 0.335, height: 0.205, foot: 0.092, rim: 0.128 } as const;
/** How long the pole is, and so much of it is to the left of the right hand. */
export const POLE = { length: 2.1, left: 1.2, radius: 0.017 } as const;
/** The basket with the grain: how wide it is, and how far below the fist that has its rim. */
export const RICE_BASKET = { radius: 0.17, height: 0.085, drop: 0.075 } as const;
/** The dipper: its bowl is so far out, and holds so much. */
export const DIPPER = { reach: 0.3, radius: 0.062 } as const;

const PAINT = '#4F8DB8';
const PAINT_DARK = '#3D7198';

/** Xô: an old bucket of tin, painted blue, with a bail of wire. Stands on its foot at -`drop`. */
export function bucketParts(full: boolean): ColoredPart[] {
  const { drop, height, foot, rim } = BUCKET;
  const at = (up: number): number => foot + (rim - foot) * (up / height);
  const wall = turned(
    [
      [0, 0],
      [foot, 0],
      [rim, height],
      [rim - 0.008, height],
      [foot - 0.006, 0.012],
      [0, 0.012],
    ],
    14,
  );
  const ends = 0.02;
  const steps = 6;
  const bail = (step: number): Point => {
    const angle = Math.PI * (1 - step / steps);
    const top = drop - height + ends;
    return [Math.cos(angle) * (rim + 0.004), height - ends + Math.sin(angle) * top, 0];
  };
  const parts: ColoredPart[] = [
    { geometry: wall, color: PAINT },
    ...[0.03, 0.12].map((up) => ({
      geometry: new TorusGeometry(at(up) + 0.001, 0.005, 3, 14).rotateX(Math.PI / 2),
      color: PAINT_DARK,
      y: up,
    })),
    {
      geometry: new TorusGeometry(rim - 0.002, 0.0075, 4, 14).rotateX(Math.PI / 2),
      color: PALETTE.steel,
      y: height,
    },
    ...Array.from({ length: steps }, (_, step) => ({
      geometry: tube(bail(step), bail(step + 1), 0.0055, 4),
      color: PALETTE.steel,
    })),
    {
      geometry: tube([-0.04, drop, 0], [0.04, drop, 0], 0.0115, 6),
      color: PALETTE.woodDark,
    },
  ];
  if (full) parts.push(...heap(at(height * 0.86) - 0.006, height * 0.84, 11));
  return parts.map((part) => ({ ...part, y: (part.y ?? 0) - drop }));
}

/** Bran up to so high, with lumps and bits of green in it. */
function heap(radius: number, y: number, seed: number): ColoredPart[] {
  const random = createRandom(seed);
  const top = shaded(
    turned(
      [
        [radius, 0],
        [radius * 0.62, 0.016],
        [0, 0.026],
      ],
      12,
    ),
    ({ x, z }) => 0.94 + Math.sin(x * 90) * Math.cos(z * 80) * 0.1,
  );
  return [
    { geometry: top, color: BRAN, y },
    ...Array.from({ length: 9 }, (_, index): ColoredPart => {
      const [angle, out] = [random() * Math.PI * 2, Math.sqrt(random()) * radius * 0.78];
      const green = index % 3 === 0;
      return {
        geometry: new IcosahedronGeometry(1, 0).scale(
          0.014 + random() * 0.008,
          0.008,
          0.012 + random() * 0.006,
        ),
        color: green ? PALETTE.leafGreen : index % 2 ? BRAN_DARK : '#DDBB7C',
        x: Math.cos(angle) * out,
        y: y + 0.02,
        z: Math.sin(angle) * out,
      };
    }),
  ];
}

/** Sào: a long thin cane, held level before the body; it runs along X, its thick end to the right. */
export function poleParts(): ColoredPart[] {
  const { length, left, radius } = POLE;
  const joints = 8;
  const at = (share: number): number => length - left - share * length;
  const thick = (share: number): number => radius * (1 - share * 0.5);
  return [
    ...Array.from({ length: joints }, (_, joint): ColoredPart => {
      const [from, to] = [joint / joints, (joint + 1) / joints];
      return {
        geometry: tube([at(from), 0, 0], [at(to), 0, 0], thick(from), 6, thick(to)),
        color: joint % 2 ? PALETTE.bamboo : '#AFC06A',
      };
    }),
    ...Array.from({ length: joints - 1 }, (_, joint): ColoredPart => ({
      geometry: new TorusGeometry(thick((joint + 1) / joints), 0.0035, 3, 7).rotateY(Math.PI / 2),
      color: PALETTE.strawShade,
      x: at((joint + 1) / joints),
    })),
    // A strip of red cloth at its thin end: that is what hens keep away from.
    {
      geometry: tube([-left + 0.02, 0, 0], [-left - 0.015, -0.19, 0.03], 0.016, 3, 0.006),
      color: PALETTE.plasticRed,
    },
    {
      geometry: tube([-left + 0.03, 0, 0], [-left + 0.045, -0.13, -0.025], 0.013, 3, 0.005),
      color: PALETTE.plasticRed,
    },
  ];
}

/** A flat basket; its rim is as high as the hand that has it. */
const flatBasket = (filled: readonly ColoredPart[]): ColoredPart[] => {
  const { radius, height, drop } = RICE_BASKET;
  return [
    { geometry: basket(radius, height, 14), color: PALETTE.straw },
    { geometry: basketRim(radius, height), color: PALETTE.strawShade },
    ...filled,
  ].map((part) => ({ ...part, y: (part.y ?? 0) - drop }));
};

/** Rá gạo: the basket with grain in it. */
export function riceBasketParts(): ColoredPart[] {
  const { radius, height } = RICE_BASKET;
  const grain: BufferGeometry = shaded(
    turned(
      [
        [radius * 0.84, 0],
        [radius * 0.5, 0.02],
        [0, 0.032],
      ],
      14,
    ),
    ({ x, z }) => (Math.sin(x * 210) * Math.sin(z * 190) > 0.15 ? 1.06 : 0.9),
  );
  return flatBasket([{ geometry: grain, color: GRAIN, y: height * 0.6 }]);
}

/** A few grains on the palm of a hand that is held out: on top of it, and some about to fall off. */
export function baitParts(): ColoredPart[] {
  const random = createRandom(77);
  return Array.from({ length: 22 }, (): ColoredPart => {
    const [angle, out] = [random() * Math.PI * 2, Math.sqrt(random()) * 0.044];
    return {
      geometry: new IcosahedronGeometry(1, 0).scale(0.007, 0.015, 0.007).rotateZ(random() * 3),
      color: random() > 0.3 ? GRAIN : PALETTE.straw,
      x: Math.cos(angle) * out,
      y: Math.sin(angle) * out,
      z: -0.05 - (0.044 - out) * 0.35,
    };
  });
}

/** The basket for the eggs: straw in it, and those that lie there already. */
export function eggBasketParts(): ColoredPart[] {
  const { radius, height } = RICE_BASKET;
  const random = createRandom(23);
  const strewn = Array.from({ length: 16 }, (_, index): ColoredPart => {
    const [angle, out, turn] = [random() * 6.28, random() * radius * 0.6, random() * Math.PI];
    const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out];
    const [dx, dz] = [Math.cos(turn) * 0.06, Math.sin(turn) * 0.06];
    return {
      geometry: tube([x - dx, 0.036, z - dz], [x + dx, 0.05 + random() * 0.02, z + dz], 0.004, 3),
      color: index % 3 ? PALETTE.straw : PALETTE.strawShade,
    };
  });
  const eggs = [
    [-0.03, 0.02, 0.4],
    [0.04, -0.02, 2.1],
  ].map(([x = 0, z = 0, turn = 0], index): ColoredPart => ({
    geometry: eggGeometry().rotateZ(1.3).rotateY(turn),
    color: index ? DUCK_EGG : EGG_SHELL,
    ...{ x, y: height * 0.86, z },
  }));
  return flatBasket([...strewn, ...eggs]);
}

/** Xơ mướp: the dry inside of a loofah, with lather on it, lying across the palm. */
export function loofahParts(): ColoredPart[] {
  const random = createRandom(31);
  const body = shaded(
    turned(
      [
        [0, -0.085],
        [0.036, -0.075],
        [0.042, 0],
        [0.035, 0.078],
        [0, 0.088],
      ],
      9,
    ),
    ({ x, y, z }) => 0.95 + Math.sin(y * 170 + Math.atan2(z, x) * 5) * 0.12,
  );
  return [
    { geometry: body.rotateZ(Math.PI / 2), color: '#D8C184', y: -0.045 },
    ...Array.from({ length: 11 }, (): ColoredPart => ({
      geometry: new IcosahedronGeometry(0.014 + random() * 0.017, 1),
      color: random() < 0.7 ? '#FFFFFF' : '#E4F1F6',
      x: (random() - 0.5) * 0.17,
      y: -0.055 - random() * 0.03,
      z: (random() - 0.5) * 0.085,
    })),
  ];
}

export const ROPE = '#C9A873';

/** Dây dừa: a few turns of rope round the hand that has it; the rest of it runs to a pig. */
export function ropeParts(): ColoredPart[] {
  return [0, 1, 2].map((turn): ColoredPart => ({
    geometry: new TorusGeometry(0.052 - turn * 0.002, 0.0095, 5, 12)
      .scale(1, 1.55, 1)
      .rotateY(Math.PI / 2 + (turn - 1) * 0.3)
      .rotateX((turn - 1) * 0.16),
    color: turn === 1 ? '#B8945E' : ROPE,
    x: (turn - 1) * 0.02,
    y: -0.045,
  }));
}

/** Thau: a basin of tin with water in it, for whoever washes a pig. It stands on the origin. */
export function basinParts(): ColoredPart[] {
  return [
    {
      geometry: turned(
        [
          [0, 0],
          [0.14, 0],
          [0.2, 0.1],
          [0.212, 0.104],
          [0.196, 0.1],
          [0.134, 0.012],
          [0, 0.012],
        ],
        16,
      ),
      color: PALETTE.steel,
    },
    { geometry: new CylinderGeometry(0.182, 0.18, 0.004, 16), color: '#9CCBD6', y: 0.074 },
    ...[0.4, 1.3, 2.9, 3.4, 5].map((angle, index): ColoredPart => ({
      geometry: new IcosahedronGeometry(0.02 + (index % 3) * 0.006, 1).scale(1, 0.6, 1),
      color: '#F4FAFC',
      x: Math.cos(angle) * 0.14,
      y: 0.08,
      z: Math.sin(angle) * 0.14,
    })),
  ];
}

/** The lid of the jar with the bran: boards on two battens, and a knob to push it aside by. */
export function jarLidParts(): ColoredPart[] {
  const boards = [-0.225, -0.075, 0.075, 0.225].map((z, index): ColoredPart => {
    const long = 2 * Math.sqrt(0.32 ** 2 - Math.max(Math.abs(z) - 0.07, 0) ** 2);
    return {
      geometry: new BoxGeometry(long * 0.97, 0.024, 0.145),
      ...{ color: index % 2 ? '#A87B49' : PALETTE.wood, y: 0.014, z },
    };
  });
  return [
    ...boards,
    ...[-0.14, 0.14].map((x): ColoredPart => ({
      geometry: new BoxGeometry(0.05, 0.02, 0.5),
      ...{ color: PALETTE.woodDark, x, y: 0.035 },
    })),
    { geometry: tube([-0.12, 0.062, 0], [0.12, 0.062, 0], 0.017, 6), color: PALETTE.bambooOld },
  ];
}

/** Gáo dừa: half a coconut on a stick of bamboo, with water in it, or bran, or nothing. */
export function dipperParts(holds: 'water' | 'bran' | null = null): ColoredPart[] {
  const { reach, radius } = DIPPER;
  const shell = new SphereGeometry(radius, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const inside = new SphereGeometry(radius * 0.93, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  // Seen from within: its faces look the other way.
  inside.scale(-1, 1, 1);
  const level = { y: -radius * 0.42, z: -reach };
  const water = {
    ...{ geometry: new CylinderGeometry(radius * 0.8, radius * 0.8, 0.004, 12), color: '#BFE0E4' },
    ...level,
  };
  // Heaped up over the rim.
  const bran = {
    geometry: new SphereGeometry(radius * 0.95, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2),
    ...{ color: BRAN, z: -reach },
  };
  bran.geometry.scale(1, 0.55, 1);
  const contents: ColoredPart[] = holds === null ? [] : [holds === 'water' ? water : bran];
  return [
    {
      geometry: tube([0, 0, 0.08], [0, -0.012, -reach + radius * 0.6], 0.011, 5),
      color: '#D6BA70',
    },
    { geometry: shell, color: '#5A3B26', z: -reach },
    { geometry: inside, color: '#8A6A48', z: -reach },
    {
      geometry: new TorusGeometry(radius * 0.97, 0.005, 4, 12).rotateX(Math.PI / 2),
      color: '#7A5638',
      z: -reach,
    },
    ...contents,
  ];
}

const EGG = { long: 0.0375, wide: 0.0272, blunt: 0.16, rows: 9 } as const;

/** Trứng: as large as it has to be to be seen in a mitten. */
export function eggGeometry(): BufferGeometry {
  const { long, wide, blunt, rows } = EGG;
  return turned(
    Array.from({ length: rows + 1 }, (_, row) => {
      const turn = (row / rows) * Math.PI;
      // Wider below its middle than above it, and with no edge anywhere.
      const round = Math.sin(turn) * (1 + Math.cos(turn) * blunt);
      return [round * wide, -Math.cos(turn) * long] as const;
    }),
    14,
  );
}
