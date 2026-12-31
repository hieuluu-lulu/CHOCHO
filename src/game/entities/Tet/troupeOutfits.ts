import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import type { TroupeRole } from '../../../data/tet';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { ellipsoid } from '../../../utils/ellipsoid';
import { tube, turned } from '../../world/kit/shapes';
import { limb, type FigurePart } from '../Figure/figureModel';
import { HAND_DROP } from '../Player/playerRig';

/** What the people of the lion troupe wear and carry, on the bones that carry it. */

const RED = '#D2281E';
const DEEP = '#8E1414';
const GOLD = '#FFC52E';
const DARK = '#2A1B16';
const WHITE = '#FFF8EA';
const SKIN = '#FFC9A6';
const BRASS = '#E9B949';
const { sin, cos, PI } = Math;

const lump = (x: number, y: number, z: number, detail = 2): BufferGeometry =>
  ellipsoid(x, y, z, detail);

/** The mask of ông Địa goes over the whole head: half its width, height and depth. */
const MASK = [0.5, 0.45, 0.44] as const;

/** Onto the mask: so far to the side, and up, in radians. */
function onMask(
  geometry: BufferGeometry,
  color: string,
  aside: number,
  up: number,
  out = 1,
): ColoredPart {
  const level = cos(up) * out;
  geometry.rotateX(up).rotateY(-aside);
  return {
    ...{ geometry, color },
    x: sin(aside) * level * MASK[0],
    y: sin(up) * MASK[1] * out,
    z: -cos(aside) * level * MASK[2],
  };
}
const disc = (x: number, y: number, from = 0, round = PI * 2): BufferGeometry =>
  new CircleGeometry(1, 18, from, round).rotateY(PI).scale(x, y, 1);

/** Ông Địa: a round, rosy papier-mâché face that cannot stop laughing, with two knots of hair. */
function mask(): ColoredPart[] {
  const parts: ColoredPart[] = [
    { geometry: new SphereGeometry(1, 26, 18).scale(...MASK), color: SKIN },
    // Where the jaw and the cheeks bulge out.
    { geometry: lump(0.4, 0.22, 0.34), color: SKIN, y: -0.2, z: -0.09 },
    { geometry: lump(0.075, 0.062, 0.07), color: '#FFB08C', y: -0.04, z: -0.465 },
    // The wide open mouth, with one row of teeth in it, and the tongue.
    onMask(disc(0.2, 0.17, PI, PI), DEEP, 0, -0.36, 1.045),
    onMask(disc(0.105, 0.07, PI, PI), '#F0736A', 0, -0.56, 1.075),
    onMask(new BoxGeometry(0.33, 0.045, 0.02), WHITE, 0, -0.38, 1.07),
    onMask(
      new TorusGeometry(0.2, 0.018, 5, 16, PI).rotateZ(PI).scale(1, 0.86, 1),
      RED,
      0,
      -0.36,
      1.05,
    ),
    // A red dot between the brows, for luck.
    onMask(lump(0.03, 0.036, 0.014, 1), RED, 0, 0.44, 1.01),
    // Hair round the back, from ear to ear.
    { geometry: lump(0.48, 0.42, 0.36), color: DARK, y: 0.08, z: 0.14 },
  ];
  for (const side of [-1, 1]) {
    // Laughing eyes, brows that go up, and cheeks like peaches.
    parts.push(
      onMask(new TorusGeometry(0.075, 0.017, 5, 10, PI), DARK, side * 0.42, 0.06, 1.015),
      onMask(
        new TorusGeometry(0.11, 0.02, 5, 9, PI * 0.8).rotateZ(PI * 0.1),
        DARK,
        side * 0.44,
        0.34,
        1.0,
      ),
      onMask(lump(0.1, 0.085, 0.04, 2), '#FF8B7A', side * 0.74, -0.2, 0.99),
      // Large ears are a long life.
      { geometry: lump(0.05, 0.13, 0.085, 1), color: SKIN, x: side * 0.5, y: -0.03 },
      { geometry: lump(0.045, 0.055, 0.05, 1), color: '#FFB08C', x: side * 0.51, y: -0.15 },
      // Two knots of hair with a red band round each.
      { geometry: lump(0.105, 0.1, 0.105), color: DARK, x: side * 0.23, y: 0.5, z: 0.04 },
      {
        geometry: new TorusGeometry(0.068, 0.024, 5, 12).rotateX(PI / 2),
        color: RED,
        ...{ x: side * 0.215, y: 0.415, z: 0.04 },
      },
    );
  }
  return parts;
}

/** Quạt mo: a broad fan of palm leaf, with its ribs. */
function fan(): ColoredPart[] {
  const parts: ColoredPart[] = [
    { geometry: tube([0, 0.05, 0.03], [0, -0.06, -0.12], 0.016, 5), color: '#9C6B35' },
    {
      geometry: new CylinderGeometry(0.2, 0.2, 0.014, 18).rotateZ(PI / 2).scale(1, 1.05, 0.92),
      color: '#E9C98A',
      ...{ y: -0.16, z: -0.27 },
    },
    {
      geometry: new TorusGeometry(0.2, 0.012, 4, 18).rotateY(PI / 2).scale(1, 1.05, 0.92),
      color: RED,
      ...{ y: -0.16, z: -0.27 },
    },
  ];
  for (const angle of [-0.7, -0.35, 0, 0.35, 0.7])
    for (const x of [-0.009, 0.009])
      parts.push({
        geometry: tube(
          [x, -0.07, -0.13],
          [x, -0.15 + sin(angle) * 0.17, -0.3 - cos(angle) * 0.13],
          0.004,
          3,
        ),
        color: '#B98D4C',
      });
  return parts;
}

/** The belly that he is so proud of, with a sash under it. */
const belly = (): ColoredPart[] => [
  { geometry: lump(0.27, 0.25, 0.24), color: '#1F9E77', y: 0.1, z: -0.13 },
  {
    geometry: new TorusGeometry(0.25, 0.035, 6, 20).rotateX(PI / 2 + 0.2).scale(1.02, 1, 1.02),
    color: GOLD,
    ...{ y: -0.03, z: -0.07 },
  },
  { geometry: lump(0.05, 0.05, 0.04, 1), color: GOLD, y: -0.05, z: -0.34 },
  ...[-1, 1].map((side) => ({
    geometry: tube([0, -0.06, -0.345], [side * 0.07, -0.24, -0.35], 0.022, 5),
    color: GOLD,
  })),
];

/** A barrel of a drum hangs before the drummer on a red strap over the shoulders. */
function drum(): ColoredPart[] {
  const [y, z] = [-0.06, -0.42];
  const body = turned(
    [
      [0.19, -0.13],
      [0.225, -0.06],
      [0.235, 0],
      [0.225, 0.06],
      [0.19, 0.13],
    ],
    18,
  );
  const parts: ColoredPart[] = [
    { geometry: body, color: RED, y, z },
    ...[-0.131, 0.131].map((at) => ({
      geometry: new CylinderGeometry(0.19, 0.19, 0.012, 18),
      color: '#F4E3BE',
      ...{ y: y + at, z },
    })),
    ...[-0.105, 0.105].map((at) => ({
      geometry: new TorusGeometry(0.207, 0.014, 4, 18).rotateX(PI / 2),
      color: GOLD,
      ...{ y: y + at, z },
    })),
  ];
  for (let nail = 0; nail < 14; nail += 1) {
    const angle = (nail / 14) * PI * 2;
    parts.push({
      geometry: lump(0.014, 0.014, 0.014, 0),
      color: WHITE,
      ...{ x: cos(angle) * 0.214, y: y + 0.075, z: z + sin(angle) * 0.214 },
    });
  }
  for (const side of [-1, 1])
    parts.push(
      {
        geometry: tube([side * 0.17, y + 0.06, z + 0.13], [side * 0.12, 0.37, -0.1], 0.02, 4),
        color: GOLD,
      },
      { geometry: tube([side * 0.12, 0.37, -0.1], [side * 0.1, 0.36, 0.12], 0.02, 4), color: GOLD },
    );
  return parts;
}

const stick = (): ColoredPart[] => [
  { geometry: tube([0, 0.02, 0.07], [0, -0.03, -0.24], 0.015, 5), color: '#C98F4E' },
  { geometry: lump(0.028, 0.028, 0.034, 1), color: RED, y: -0.032, z: -0.245 },
  { geometry: tube([0, 0.02, 0.07], [0.02, -0.07, 0.1], 0.012, 4), color: RED },
];

/** Chập chõa: a plate of brass in either hand, hollow sides towards each other, a tassel behind. */
const plate = (side: -1 | 1): ColoredPart[] => [
  {
    geometry: turned(
      [
        [0.165, 0],
        [0.075, 0.022],
        [0.06, 0.055],
        [0, 0.065],
      ],
      18,
    ).rotateZ((-side * PI) / 2),
    color: BRASS,
    ...{ x: -side * 0.075, y: -0.02, z: -0.05 },
  },
  // Nearly flat inside, as seen from the other one.
  {
    geometry: new CylinderGeometry(0.16, 0.16, 0.006, 18).rotateZ(PI / 2),
    color: '#F4CC66',
    ...{ x: -side * 0.077, y: -0.02, z: -0.05 },
  },
  {
    geometry: new TorusGeometry(0.163, 0.009, 4, 20).rotateY(PI / 2),
    color: '#FFE08A',
    ...{ x: -side * 0.075, y: -0.02, z: -0.05 },
  },
  { geometry: tube([side * 0.05, -0.02, 0], [side * 0.08, -0.18, 0.02], 0.02, 4), color: RED },
];

/** The uniform: a sash round the waist, and a red band round the head with its ends behind. */
const sash = (): ColoredPart[] => [
  {
    geometry: new TorusGeometry(0.215, 0.032, 5, 18).rotateX(PI / 2).scale(1.04, 1, 0.9),
    color: GOLD,
    y: 0.055,
  },
];
const band = (): ColoredPart[] => [
  {
    geometry: new TorusGeometry(0.3, 0.03, 5, 20).rotateX(PI / 2 - 0.14).scale(1.03, 1.2, 1),
    ...{ color: RED, y: 0.12 },
  },
  ...[-1, 1].map((side) => ({
    geometry: tube([0, 0.09, 0.31], [side * 0.09, -0.1, 0.38], 0.022, 4),
    color: RED,
  })),
];

const inHand = (side: 'left' | 'right', parts: readonly ColoredPart[]): FigurePart[] =>
  limb(
    `${side}-forearm`,
    parts.map((part) => ({ ...part, y: (part.y ?? 0) - HAND_DROP })),
  );

export function outfitOf(role: TroupeRole): FigurePart[] {
  switch (role) {
    case 'dia':
      return [...limb('head', mask()), ...limb('torso', belly()), ...inHand('right', fan())];
    case 'drum':
      return [
        ...limb('head', band()),
        ...limb('torso', [...sash(), ...drum()]),
        ...inHand('left', stick()),
        ...inHand('right', stick()),
      ];
    case 'cymbals':
      return [
        ...limb('head', band()),
        ...limb('torso', sash()),
        ...inHand('left', plate(-1)),
        ...inHand('right', plate(1)),
      ];
    case 'kid':
      return [];
  }
}
