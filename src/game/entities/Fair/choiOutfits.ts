import { BoxGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import { CHOI_BAND, CHOI_HIEU, CHOI_RUNNER, CHOI_SITTERS } from '../../../data/choi';
import { createFolkLook, type FolkFace, type FolkLook } from '../../../data/folk';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube, turned } from '../../world/kit/shapes';
import { limb, type FigurePart } from '../Figure/figureModel';
import { HAND_DROP } from '../Player/playerRig';
import { beaterParts } from './choiProps';

/** What the people of bài chòi look like, what they wear for the feast, and what they hold. */

const DARK = '#2A1B16';
const GOLD = '#E8B23A';
const BAMBOO = '#D8B06A';
const BAMBOO_DARK = '#A97B3E';
const LACQUER = '#7A2A1E';

interface Dress {
  readonly woman: boolean;
  readonly old?: boolean;
  readonly child?: boolean;
  readonly hair: FolkLook['hair'];
  readonly top: FolkLook['top'];
  /** The top, what it is trimmed with, and the legs. */
  readonly colors: readonly [top: string, trim: string, legs: string];
  readonly beard?: FolkFace['beard'];
  readonly glasses?: boolean;
}

/** In their good clothes, bareheaded: it is evening, and a leaf hat would hide the others. */
function dressed(seed: number, dress: Dress): FolkLook {
  const { woman, old = false, child = false, hair, top, beard = 'none', glasses = false } = dress;
  const look = createFolkLook({ seed, task: 'chat', old, child, hat: 'none', hold: 'none' });
  const [color, trim, legs] = dress.colors;
  const { brows, mouth } = look.face;
  return {
    ...{ ...look, hair, top, rolled: false },
    face: {
      ...{ ...look.face, beard, glasses, blush: woman || child },
      brows: brows === 'slanted' ? 'thin' : brows,
      mouth: mouth === 'open' ? 'grin' : mouth,
    },
    colors: { ...look.colors, top: color, trim, legs },
  };
}

/** Mệ Thìa, chú Mẹo, o Lài, cậu Sửu, mụ Đào, ông Mười, o Bưởi and dượng Út. */
const SITTERS: readonly Dress[] = [
  {
    ...{ woman: true, old: true, hair: 'bun', top: 'blouse' },
    colors: ['#7C5A9E', '#EBD9F2', '#2E2A33'],
  },
  {
    ...{ woman: false, hair: 'short', top: 'shirt', beard: 'moustache' },
    colors: ['#E9E2CF', '#3E6FB5', '#3A4152'],
  },
  {
    ...{ woman: true, hair: 'long', top: 'blouse' },
    colors: ['#E77FA3', '#FBEFE6', '#2E2A33'],
  },
  {
    ...{ woman: false, hair: 'curly', top: 'shirt' },
    colors: ['#3F9C8F', '#F1E3C2', '#4A4038'],
  },
  {
    ...{ woman: true, hair: 'bob', top: 'blouse' },
    colors: ['#D8503C', '#F8E2A8', '#2C2C3A'],
  },
  {
    ...{ woman: false, old: true, hair: 'balding', top: 'shirt', beard: 'goatee', glasses: true },
    colors: ['#6E8C5A', '#F1E3C2', '#3B3A36'],
  },
  {
    ...{ woman: true, hair: 'bun', top: 'blouse' },
    colors: ['#F0A93C', '#FFF4DA', '#3A2E3E'],
  },
  {
    ...{ woman: false, hair: 'short', top: 'shirt' },
    colors: ['#4C76B8', '#F4EBD6', '#3E3A36'],
  },
];

const HIEU: Dress = {
  ...{ woman: false, hair: 'short', top: 'tunic', beard: 'moustache' },
  colors: ['#1F4FA0', GOLD, '#F6F1E3'],
};
const RUNNER: Dress = {
  ...{ woman: true, child: true, hair: 'pigtails', top: 'shirt' },
  colors: ['#F08A2C', '#FFF1CF', '#C2362B'],
};
const BAND: readonly Dress[] = [
  {
    ...{ woman: false, old: true, hair: 'short', top: 'blouse', beard: 'goatee' },
    colors: ['#3B3F55', GOLD, '#F1ECDD'],
  },
  {
    ...{ woman: false, hair: 'short', top: 'blouse' },
    colors: ['#8C2F2A', GOLD, '#F1ECDD'],
  },
  {
    ...{ woman: true, hair: 'bun', top: 'blouse' },
    colors: ['#2F8F6E', '#F8E8B8', '#F1ECDD'],
  },
];

/** Khăn đóng: a cloth wound round and round, one turn a little above the other. */
function turban(color: string, shade: string): FigurePart[] {
  const turns = 5;
  return limb('head', [
    ...Array.from({ length: turns }, (_, turn): ColoredPart => {
      const up = turn / (turns - 1);
      return {
        geometry: new TorusGeometry(0.296 - up * 0.052, 0.038, 6, 24)
          .rotateX(Math.PI / 2 + 0.16)
          .scale(1, 0.92, 1),
        color: turn % 2 ? shade : color,
        y: 0.13 + up * 0.13,
        z: 0.02 + up * 0.012,
      };
    }),
    {
      geometry: turned(
        [
          [0.24, 0.24],
          [0.17, 0.285],
          [0, 0.3],
        ],
        18,
      ).rotateX(0.16),
      color: shade,
      z: 0.03,
    },
  ]);
}

/** Áo dài: its two flaps hang down over the knees, open at the sides from the hips on. */
function flaps(color: string, hem: string): FigurePart[] {
  const profile = [
    [0.226, 0.42],
    [0.242, 0.3],
    [0.262, 0.16],
    [0.272, 0.13],
  ].map(([radius = 0, height = 0]) => new Vector2(radius, height));
  const half = Math.PI * 0.86;
  // Seen from both sides: the same shape once more, turned inside out.
  const flap = (from: number, points: Vector2[], tint: string): ColoredPart[] => [
    { geometry: new LatheGeometry(points, 9, from, half).scale(1, 1, 0.84), color: tint },
    {
      geometry: new LatheGeometry([...points].reverse(), 9, from, half).scale(0.985, 1, 0.827),
      color: tint,
    },
  ];
  const starts = [-half / 2, Math.PI - half / 2];
  return limb(
    'body',
    starts.flatMap((from) => [
      ...flap(from, profile.slice(0, 3), color),
      ...flap(from, profile.slice(2), hem),
    ]),
  );
}

/** Round medallions on the cloth, as on a good áo dài. */
const medallions = (): FigurePart[] =>
  limb('torso', [
    ...[
      [-0.09, 0.24],
      [0.1, 0.13],
    ].map(([x = 0, y = 0]) => ({
      geometry: new TorusGeometry(0.034, 0.0075, 4, 12).scale(1, 1, 0.5).rotateX(0.1),
      ...{ color: GOLD, x, y, z: -0.19 + Math.abs(x) * 0.25 },
    })),
  ]);

/** Ống thẻ: the tube with all the cards in it, upright on his left forearm. */
export const TUBE = { radius: 0.066, height: 0.27, tilt: -1.9, ahead: -0.075 } as const;
function cardTube(): FigurePart[] {
  const { radius, height, tilt, ahead } = TUBE;
  const heads = [
    [-0.03, 0.01, 0.2],
    [0.012, -0.03, -0.15],
    [0.034, 0.02, 0.1],
    [-0.008, 0.036, -0.3],
    [0, 0, 0],
  ] as const;
  const parts: ColoredPart[] = [
    {
      geometry: turned(
        [
          [0, -0.1],
          [radius, -0.1],
          [radius * 1.03, 0.02],
          [radius, height - 0.1],
          [radius * 0.84, height - 0.1],
          [radius * 0.84, height - 0.2],
        ],
        14,
      ),
      color: BAMBOO,
    },
    ...[-0.075, height - 0.125].map((y) => ({
      geometry: new TorusGeometry(radius * 1.03, 0.009, 5, 16).rotateX(Math.PI / 2),
      ...{ color: '#C9301F', y },
    })),
    ...heads.map(([x, z, turn], index) => ({
      geometry: new BoxGeometry(0.052, 0.13, 0.007)
        .rotateZ(turn * 0.5)
        .rotateY(turn * 3)
        .translate(x, height - 0.06 + index * 0.008, z),
      color: index % 2 ? BAMBOO : '#F3E2B4',
    })),
  ];
  return limb(
    'left-forearm',
    parts.map((part) => {
      part.geometry.translate(part.x ?? 0, part.y ?? 0, ahead + (part.z ?? 0)).rotateX(tilt);
      return { geometry: part.geometry, color: part.color, y: -HAND_DROP };
    }),
  );
}

/** The pole for the flags: from her hand up over her head, and a fork at its end. */
export const POLE = { below: 0.42, above: 1.42, tilt: -1.57 } as const;
function pole(): FigurePart[] {
  const { below, above, tilt } = POLE;
  const parts = [
    tube([0, -below, 0], [0, above, 0], 0.013, 6, 0.0085),
    tube([0, above - 0.01, 0], [0.028, above + 0.05, 0], 0.006, 4),
    tube([0, above - 0.01, 0], [-0.028, above + 0.05, 0], 0.006, 4),
  ];
  return limb(
    'right-forearm',
    parts.map((geometry) => ({
      ...{ geometry: geometry.rotateX(tilt), color: BAMBOO_DARK, y: -HAND_DROP },
    })),
  );
}

/** A headband with a knot over the ear, and a sash: one sees her come from afar. */
const sash = (): FigurePart[] => [
  ...limb('head', [
    {
      geometry: new TorusGeometry(0.297, 0.024, 5, 24).rotateX(Math.PI / 2 + 0.2).scale(1, 1.4, 1),
      ...{ color: '#C9301F', y: 0.12, z: 0.015 },
    },
    { geometry: new SphereGeometry(0.036, 7, 5), color: '#C9301F', x: 0.29, y: 0.11, z: 0.09 },
  ]),
  ...limb('torso', [
    {
      geometry: new TorusGeometry(0.218, 0.026, 5, 20).rotateX(Math.PI / 2).scale(1, 1.3, 0.86),
      ...{ color: GOLD, y: 0.06 },
    },
    {
      geometry: tube([0.17, 0.05, 0.12], [0.24, -0.14, 0.14], 0.026, 5, 0.034),
      color: GOLD,
    },
  ]),
];

/** Đàn cò: a small box on the thigh with a snake's skin before it, and a long neck with two pegs. */
function fiddle(): FigurePart[] {
  const [foot, head] = [
    [-0.13, 0.52, -0.25],
    [-0.16, 1.2, -0.31],
  ] as const;
  return [
    ...limb('body', [
      { geometry: tube(foot, head, 0.013, 6, 0.01), color: DARK },
      {
        geometry: turned(
          [
            [0, -0.075],
            [0.045, -0.075],
            [0.04, 0.02],
            [0.056, 0.075],
            [0, 0.076],
          ],
          6,
        ).rotateX(-Math.PI / 2),
        ...{ color: LACQUER, x: -0.13, y: 0.55, z: -0.25 },
      },
      {
        geometry: new SphereGeometry(0.05, 10, 6).scale(1, 1, 0.12),
        ...{ color: '#D9C48E', x: -0.13, y: 0.55, z: -0.327 },
      },
      ...[1.05, 1.12].map((y) => ({
        geometry: tube([-0.155, y, -0.3], [-0.155, y + 0.015, -0.18], 0.0085, 5, 0.013),
        color: LACQUER,
      })),
      ...[-0.006, 0.006].map((x) => ({
        geometry: tube([-0.13 + x, 0.55, -0.335], [-0.157 + x, 1.1, -0.32], 0.0022, 3),
        color: '#F4ECD8',
      })),
    ]),
    // The bow lies across the strings, a little ahead of the fist.
    ...limb('right-forearm', [
      {
        geometry: tube(
          [0.06, -HAND_DROP - 0.02, -0.03],
          [-0.5, -HAND_DROP + 0.01, -0.05],
          0.0075,
          5,
        ),
        color: BAMBOO_DARK,
      },
      {
        geometry: tube(
          [0.05, -HAND_DROP - 0.045, -0.03],
          [-0.49, -HAND_DROP - 0.005, -0.05],
          0.004,
          4,
        ),
        color: '#F4ECD8',
      },
    ]),
  ];
}

const sticks = (): FigurePart[] =>
  (['left-forearm', 'right-forearm'] as const).flatMap((bone) =>
    limb(bone, [
      {
        geometry: tube([0, -HAND_DROP + 0.02, 0.04], [0, -HAND_DROP - 0.16, -0.2], 0.012, 6, 0.009),
        color: BAMBOO,
      },
    ]),
  );

/** Sanh: a slat of hard wood in each hand. */
const slats = (): FigurePart[] =>
  (['left-forearm', 'right-forearm'] as const).flatMap((bone, side) =>
    limb(bone, [
      {
        geometry: new BoxGeometry(0.016, 0.046, 0.26).rotateX(0.2),
        ...{ color: LACQUER, x: side ? -0.055 : 0.055, y: -HAND_DROP - 0.03, z: -0.09 },
      },
    ]),
  );

const inFist = (): FigurePart[] =>
  limb(
    'right-forearm',
    beaterParts().map((part) => ({ ...part, y: (part.y ?? 0) - HAND_DROP })),
  );

/** All of them in the order of `ChoiTeam.people`: how they look, and what is on their bones. */
export function choiPeople(): {
  readonly looks: readonly FolkLook[];
  readonly worn: readonly (readonly FigurePart[])[];
} {
  const plain: Dress = { woman: true, hair: 'bun', top: 'blouse', colors: [GOLD, GOLD, DARK] };
  const sitters = CHOI_SITTERS.map(({ seed }, index) => dressed(seed, SITTERS[index] ?? plain));
  const band = CHOI_BAND.map(({ seed }, index) => dressed(seed, BAND[index] ?? plain));
  const hieu = { ...dressed(CHOI_HIEU.seed, HIEU), scale: 1.24, build: 0.96 };
  return {
    looks: [...sitters, hieu, dressed(CHOI_RUNNER.seed, RUNNER), ...band],
    worn: [
      ...sitters.map(inFist),
      [...turban('#23315E', '#1A2446'), ...flaps('#1F4FA0', GOLD), ...medallions(), ...cardTube()],
      [...pole(), ...sash()],
      [...turban('#2B2B33', '#1E1E26'), ...fiddle()],
      [...turban('#7E241F', '#5E1814'), ...sticks()],
      slats(),
    ],
  };
}
