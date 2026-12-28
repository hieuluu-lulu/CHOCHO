import {
  BoxGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import type { FolkFace, FolkLook } from '../../../data/folk';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { RING_COLORS, RING_WAIST, swimRingParts } from '../../world/kit/bathing';
import { wovenInLap, wovenStrip } from '../../world/kit/basketWork';
import { sheaf } from '../../world/kit/fieldProps';
import { tube } from '../../world/kit/shapes';
import { bindParts, limb, type FigureBoneName, type FigurePart } from '../Figure/figureModel';
import { turned } from '../Figure/figureShapes';
import { HAND_DROP, THIGH_LENGTH, UPPER_ARM_LENGTH } from '../Player/playerRig';
import { createBroom } from './broom';
import { createSaltRake } from './raking';
import { createWateringCan } from './watering';

/** Half the size of a head: a little taller than it is deep. */
const HEAD = [0.3, 0.29, 0.285] as const;
const DARK = '#2A1B16';
const WHITE = '#F8F5EC';
const SIDES = 9;

const lump = (x: number, y: number, z: number, detail = 1): BufferGeometry =>
  new IcosahedronGeometry(1, detail).scale(x, y, z);

/**
 * Somebody of the crowd on the bones of a figure, for about a tenth of its triangles: the same
 * build and the same large head, with features simple enough to be read across a street. `worn` is
 * what else is on their bones: a mask, or a drum on a strap.
 */
export function createFolkGeometry(
  look: FolkLook,
  worn: readonly FigurePart[] = [],
): BufferGeometry {
  const { colors } = look;
  const long = look.top === 'blouse' || look.top === 'tunic';
  const parts: FigurePart[] = [
    ...limb('torso', torso(look)),
    ...limb('head', head(look)),
    ...(['left', 'right'] as const).flatMap((side) => [
      ...limb(`${side}-arm`, [
        {
          geometry: turned(
            [
              [0.062, -UPPER_ARM_LENGTH - 0.02],
              [0.078, -0.09],
              [0.08, -0.02],
              [0.045, 0.045],
              [0, 0.05],
            ],
            7,
          ),
          color: look.top === 'vest' ? colors.skin : colors.top,
        },
      ]),
      ...limb(`${side}-forearm`, [
        {
          geometry: turned(
            [
              [0.05, -0.15],
              [0.055, -0.04],
              [0.05, 0.02],
            ],
            7,
          ),
          color: long ? colors.top : colors.skin,
        },
        { geometry: lump(0.068, 0.08, 0.064), color: colors.skin, y: -HAND_DROP },
      ]),
      ...limb(`${side}-leg`, [
        {
          geometry: turned(
            [
              [0.076, -THIGH_LENGTH - 0.02],
              [0.1, -0.08],
              [0.098, 0],
              [0, 0.04],
            ],
            7,
          ),
          color: colors.legs,
        },
      ]),
      ...limb(`${side}-shin`, [
        {
          geometry: turned(
            [
              [look.rolled ? 0.05 : 0.066, -0.18],
              [look.rolled ? 0.058 : 0.07, -0.05],
              [0.068, 0.02],
            ],
            7,
          ),
          color: look.rolled ? colors.skin : colors.legs,
        },
        { geometry: lump(0.07, 0.046, 0.12, 0), color: colors.skin, y: -0.19, z: -0.045 },
      ]),
    ]),
    ...held(look),
    ...worn,
  ];
  return bindParts(parts).geometry;
}

/** Hips to collar. A tunic hangs down to the knees, a blouse over the hips. */
function torso({ build, top, colors }: FolkLook): ColoredPart[] {
  const flat = (geometry: BufferGeometry): BufferGeometry => geometry.scale(build, 1, 0.84 * build);
  const hem = top === 'tunic' ? -0.2 : top === 'blouse' ? -0.05 : 0.04;
  const parts: ColoredPart[] = [
    {
      geometry: flat(
        turned(
          [
            [0, -0.07],
            [0.15, -0.055],
            [0.21, 0.05],
          ],
          SIDES,
        ),
      ),
      color: colors.legs,
    },
    {
      geometry: flat(
        turned(
          [
            [hem < 0 ? 0.245 : 0.222, hem],
            [0.222, 0.12],
            [0.2, 0.28],
            [0.12, 0.4],
            [0.07, 0.43],
          ],
          SIDES,
        ),
      ),
      color: colors.top,
    },
  ];
  if (top === 'shirt' || top === 'vest')
    parts.push({
      geometry: new BoxGeometry(0.03, 0.26, 0.02).rotateX(0.14),
      color: colors.trim,
      y: 0.24,
      z: -0.172 * build,
    });
  if (top === 'blouse')
    for (const y of [0.1, 0.18, 0.26])
      parts.push({
        geometry: lump(0.014, 0.014, 0.01, 0),
        color: colors.trim,
        y,
        z: -0.186 * build + (y - 0.1) * 0.1,
      });
  if (top === 'tunic')
    parts.push({
      geometry: new TorusGeometry(0.085, 0.02, 4, SIDES).rotateX(Math.PI / 2),
      color: colors.trim,
      y: 0.42,
    });
  return parts;
}

function head(look: FolkLook): ColoredPart[] {
  const { colors, face } = look;
  return [
    { geometry: lump(...HEAD, 2), color: colors.skin },
    ...[-1, 1].map((side) => ({
      geometry: lump(0.055, 0.076, 0.05, 0),
      color: colors.skin,
      x: side * 0.295,
      y: -0.02,
    })),
    ...hairOf(look),
    ...hatOf(look),
    ...faceOf(face, colors.skin, colors.hair),
  ];
}

/** Puts a feature onto the head: turned `aside` and raised by `up`, in radians. */
function onFace(
  geometry: BufferGeometry,
  color: string,
  aside: number,
  up: number,
  out = 1,
): ColoredPart {
  const level = Math.cos(up);
  const x = Math.sin(aside) * level * HEAD[0] * out;
  const z = -Math.cos(aside) * level * HEAD[2] * out;
  geometry.rotateX(up).rotateY(-aside);
  return { geometry, color, x, y: Math.sin(up) * HEAD[1] * out, z };
}

/** A flat oval that looks out of the face. */
const spot = (x: number, y: number): BufferGeometry =>
  new CircleGeometry(1, 9).rotateY(Math.PI).scale(x, y, 1);

function faceOf(face: FolkFace, skin: string, hair: string): ColoredPart[] {
  const parts: ColoredPart[] = [];
  const { eyes, brows, mouth, beard, nose } = face;
  for (const side of [-1, 1]) {
    const aside = side * 0.4;
    if (eyes === 'smiling') {
      const arc = new TorusGeometry(0.042, 0.012, 4, 6, Math.PI);
      parts.push(onFace(arc, DARK, aside, 0.0, 1.01));
    } else {
      const size =
        eyes === 'wide' ? [0.05, 0.062] : eyes === 'narrow' ? [0.046, 0.026] : [0.038, 0.05];
      if (eyes === 'wide') parts.push(onFace(spot(0.064, 0.076), WHITE, aside, 0.03, 1.025));
      parts.push(onFace(spot(size[0] ?? 0.04, size[1] ?? 0.05), DARK, aside, 0.03, 1.04));
      parts.push(onFace(spot(0.013, 0.015), WHITE, aside + 0.05, 0.1, 1.055));
    }
    const thick = brows === 'thick' ? 0.026 : 0.014;
    const brow = new BoxGeometry(0.09, thick, 0.02);
    brow.rotateZ(brows === 'slanted' ? side * 0.3 : brows === 'raised' ? side * -0.24 : 0);
    parts.push(onFace(brow, hair, aside, brows === 'raised' ? 0.42 : 0.33, 1.01));
    if (face.blush) parts.push(onFace(spot(0.045, 0.028), '#EE9484', side * 0.68, -0.22, 1.015));
    if (face.glasses)
      parts.push(onFace(new TorusGeometry(0.066, 0.009, 4, 9), DARK, aside, 0.03, 1.05));
    if (face.old) {
      const line = new BoxGeometry(0.006, 0.06, 0.012).rotateZ(side * 0.5);
      parts.push(onFace(line, '#A66A48', side * 0.44, -0.4, 1));
    }
  }
  if (face.glasses) parts.push(onFace(new BoxGeometry(0.08, 0.01, 0.01), DARK, 0, 0.05, 1.07));
  const bridge = new IcosahedronGeometry(1, 0).scale(0.04 * nose, 0.036 * nose, 0.04 * nose);
  parts.push(onFace(bridge, shade(skin), 0, -0.14, 1.02));
  if (face.mole !== 0)
    parts.push(onFace(lump(0.013, 0.013, 0.01, 0), DARK, face.mole * 0.34, -0.42, 1.01));
  switch (mouth) {
    case 'smile':
    case 'grin': {
      const width = mouth === 'grin' ? 0.075 : 0.055;
      const arc = new TorusGeometry(width, 0.011, 4, 7, Math.PI).rotateZ(Math.PI);
      parts.push(onFace(arc, '#7A2A22', 0, mouth === 'grin' ? -0.36 : -0.42, 1.01));
      if (mouth === 'grin')
        parts.push(onFace(new BoxGeometry(0.11, 0.022, 0.012), WHITE, 0, -0.42, 1));
      break;
    }
    case 'open':
      parts.push(onFace(spot(0.045, 0.034), '#7A2A22', 0, -0.46, 1.02));
      break;
    case 'small':
      parts.push(onFace(new BoxGeometry(0.05, 0.013, 0.014), '#7A2A22', 0, -0.46, 1.005));
  }
  if (beard === 'moustache' || beard === 'full')
    for (const side of [-1, 1])
      parts.push(
        onFace(lump(0.05, 0.018, 0.018).rotateZ(side * -0.25), hair, side * 0.15, -0.29, 1.03),
      );
  if (beard === 'goatee') parts.push(onFace(lump(0.035, 0.05, 0.03), hair, 0, -0.75, 1.04));
  if (beard === 'full')
    parts.push({ geometry: lump(0.2, 0.13, 0.14), color: hair, y: -0.24, z: -0.12 });
  return parts;
}

/** A skin tone in the shade, for what sticks out of a face. */
function shade(skin: string): string {
  const value = Number.parseInt(skin.slice(1), 16);
  const part = (shift: number, by: number): number => Math.round(((value >> shift) & 255) * by);
  const mixed = (part(16, 0.93) << 16) | (part(8, 0.84) << 8) | part(0, 0.8);
  return `#${mixed.toString(16).padStart(6, '0')}`;
}

function hairOf({ hair, hat, colors }: FolkLook): ColoredPart[] {
  const color = colors.hair;
  // A hat presses the hair down: none of it comes out at the top.
  const covered = hat === 'leaf' || hat === 'cap';
  const cap = (reach: number, lift: number): ColoredPart => ({
    // Over the crown and down the back, clear of the face.
    geometry: lump(HEAD[0] * reach, HEAD[1] * (covered ? 0.92 : reach), HEAD[2] * reach, 2),
    color,
    y: covered ? 0 : lift,
    z: 0.06,
  });
  const back = (width: number, drop: number): ColoredPart => ({
    geometry: lump(width, drop, 0.1),
    color,
    y: -drop * 0.55,
    z: 0.22,
  });
  switch (hair) {
    case 'bald':
      return [];
    case 'balding':
      // A fringe from one ear round the back of the head to the other.
      return [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map((angle) => ({
        geometry: lump(0.13, 0.1, 0.05).rotateY(angle),
        color,
        x: Math.sin(angle) * 0.275,
        y: 0,
        z: Math.cos(angle) * 0.262,
      }));
    case 'short':
      return [cap(1.03, 0.05)];
    case 'curly': {
      const curls = [
        [0, 0.27, -0.08],
        [0.17, 0.24, -0.02],
        [-0.17, 0.24, -0.02],
        [0.25, 0.12, 0.1],
        [-0.25, 0.12, 0.1],
        [0.1, 0.26, 0.14],
        [-0.12, 0.25, 0.15],
        [0, 0.12, 0.27],
      ] as const;
      const under = hat === 'none' ? curls : curls.filter(([, y]) => y < 0.2);
      return [
        cap(1.01, 0.04),
        ...under.map(([x, y, z]) => ({ geometry: lump(0.1, 0.09, 0.1), color, x, y, z })),
      ];
    }
    case 'bun':
      return [
        cap(1.03, 0.045),
        { geometry: lump(0.12, 0.11, 0.1), color, y: hat === 'none' ? 0.2 : 0.02, z: 0.31 },
      ];
    case 'bob':
      return [
        cap(1.06, 0.04),
        ...[-1, 1].map((side) => ({
          geometry: lump(0.08, 0.17, 0.15),
          color,
          x: side * 0.27,
          y: -0.1,
          z: 0.06,
        })),
        back(0.27, 0.22),
      ];
    case 'long':
      return [cap(1.04, 0.045), back(0.2, 0.32)];
    case 'pigtails':
      return [
        cap(1.04, 0.045),
        ...[-1, 1].map((side) => ({
          geometry: lump(0.085, 0.15, 0.085).rotateZ(side * 0.4),
          color,
          x: side * 0.36,
          y: -0.06,
          z: 0.08,
        })),
      ];
  }
}

const SCARF = { black: '#34343C', white: '#F3EFE6' } as const;

function hatOf({ hat, colors }: FolkLook): ColoredPart[] {
  switch (hat) {
    case 'none':
      return [];
    case 'leaf':
      return [
        {
          geometry: new ConeGeometry(0.47, 0.29, 14, 1, true).rotateX(-0.1),
          color: '#F2D9A6',
          y: 0.275,
          z: 0.02,
        },
        // Its underside, which a face looks out from.
        {
          geometry: new ConeGeometry(0.46, 0.27, 14, 1, true).scale(-1, 1, 1).rotateX(-0.1),
          color: '#D9B978',
          y: 0.27,
          z: 0.02,
        },
        {
          geometry: new TorusGeometry(0.468, 0.012, 4, 14).rotateX(Math.PI / 2 - 0.1),
          color: '#D9B978',
          y: 0.13,
          z: 0.035,
        },
      ];
    case 'cap':
      return [
        {
          geometry: turned(
            [
              [0.315, 0.1],
              [0.3, 0.22],
              [0.2, 0.32],
              [0, 0.35],
            ],
            10,
          ),
          color: colors.hat,
        },
        {
          geometry: new CylinderGeometry(0.17, 0.17, 0.025, 8).scale(1, 1, 1.1),
          color: colors.hat,
          y: 0.12,
          z: -0.3,
        },
      ];
    case 'scarf': {
      // Khăn rằn: a scarf in black and white checks, wound round the head twice. It must not pass
      // for a plain white band, which is what people wear in mourning.
      const checks = 12;
      const arc = (Math.PI * 2) / checks;
      const check = (row: number, index: number): ColoredPart => ({
        geometry: new TorusGeometry(0.292 - row * 0.012, 0.042, 4, 1, arc)
          .rotateZ(index * arc)
          .rotateX(Math.PI / 2 - 0.22)
          .scale(1, 1.1, 1),
        color: (row + index) % 2 ? SCARF.white : SCARF.black,
        y: 0.105 + row * 0.072,
      });
      return [
        ...[0, 1].flatMap((row) => Array.from({ length: checks }, (_, index) => check(row, index))),
        { geometry: lump(0.05, 0.05, 0.045, 0), color: SCARF.black, x: 0.3, y: 0.12, z: 0.1 },
        {
          geometry: lump(0.045, 0.1, 0.03, 0).rotateZ(0.4),
          color: SCARF.black,
          x: 0.3,
          y: 0.03,
          z: 0.14,
        },
      ];
    }
  }
}

/** What stands above the rim of a basket that is full of something loose. */
const heap = (radius: number, height: number): BufferGeometry =>
  turned(
    [
      [radius, -0.02],
      [radius * 0.55, height * 0.6],
      [0, height],
    ],
    9,
  );

/** Gùi: a tall basket on the back, a strap over either shoulder, full of tea up to the rim. */
function creel(): ColoredPart[] {
  const behind = 0.35;
  const band = (y: number, radius: number): ColoredPart => ({
    geometry: new TorusGeometry(radius, 0.013, 3, 9).rotateX(Math.PI / 2),
    color: PALETTE.bambooOld,
    y,
    z: behind,
  });
  return [
    {
      geometry: turned(
        [
          [0, -0.13],
          [0.11, -0.13],
          [0.15, 0.08],
          [0.2, 0.31],
          [0.18, 0.31],
        ],
        9,
      ),
      color: PALETTE.straw,
      z: behind,
    },
    band(-0.12, 0.115),
    band(0.09, 0.158),
    band(0.31, 0.198),
    { geometry: lump(0.18, 0.09, 0.18), color: PALETTE.leafLight, y: 0.31, z: behind },
    { geometry: lump(0.1, 0.07, 0.1, 0), color: '#A9C94A', x: 0.05, y: 0.36, z: behind + 0.03 },
    ...[-0.13, 0.13].flatMap((x) => [
      { geometry: tube([x, 0.27, 0.2], [x, 0.38, -0.02], 0.014, 3), color: PALETTE.strawShade },
      { geometry: tube([x, 0.38, -0.02], [x, 0.16, -0.19], 0.014, 3), color: PALETTE.strawShade },
      { geometry: tube([x, 0.16, -0.19], [x * 1.6, 0.02, 0], 0.014, 3), color: PALETTE.strawShade },
    ]),
  ];
}

/** What somebody carries, bound to the hand or the shoulder that carries it. */
function held(look: FolkLook): FigurePart[] {
  const { hold, colors } = look;
  const inHand = (bone: FigureBoneName, parts: readonly ColoredPart[]): FigurePart[] =>
    limb(
      bone,
      parts.map((part) => ({ ...part, y: (part.y ?? 0) - HAND_DROP })),
    );
  switch (hold) {
    case 'none':
      return [];
    case 'seedlings':
      return inHand('left-forearm', [
        ...[-0.4, -0.15, 0.12, 0.38].map((lean, index) => ({
          geometry: new ConeGeometry(0.03, 0.3, 4).rotateZ(lean).rotateX(-1.5),
          color: index % 2 ? PALETTE.riceYoung : '#7DB84A',
          x: lean * 0.16,
          z: -0.16,
        })),
        { geometry: lump(0.05, 0.05, 0.06), color: PALETTE.bund, z: -0.02 },
      ]);
    case 'sickle':
      return inHand('right-forearm', [
        { geometry: tube([0, 0, 0.06], [0, 0, -0.12], 0.018, 5), color: PALETTE.woodDark },
        {
          geometry: new TorusGeometry(0.11, 0.012, 4, 8, Math.PI * 0.85)
            .rotateX(Math.PI / 2)
            .scale(1, 1.4, 1),
          color: PALETTE.steel,
          x: -0.09,
          z: -0.13,
        },
      ]);
    case 'sheaf':
      return limb('torso', sheaf(0.12, -0.27));
    case 'pole':
    case 'salt': {
      // Đòn gánh: a bamboo pole across the shoulder with a basket at either end.
      const parts: ColoredPart[] = [
        { geometry: tube([0.13, 0.41, -0.85], [0.13, 0.46, 0], 0.02, 5), color: PALETTE.bambooOld },
        { geometry: tube([0.13, 0.46, 0], [0.13, 0.41, 0.85], 0.02, 5), color: PALETTE.bambooOld },
      ];
      for (const end of [-0.8, 0.8]) {
        for (const lean of [-1, 1])
          parts.push({
            geometry: tube([0.13, 0.41, end], [0.13 + lean * 0.2, -0.1, end], 0.007, 3),
            color: PALETTE.strawShade,
          });
        parts.push(
          {
            geometry: turned(
              [
                [0.13, -0.22],
                [0.24, -0.09],
                [0.21, -0.08],
              ],
              9,
            ),
            color: PALETTE.straw,
            x: 0.13,
            z: end,
          },
          {
            geometry: hold === 'salt' ? heap(0.2, 0.17) : lump(0.19, 0.1, 0.19),
            color: hold === 'salt' ? PALETTE.salt : end < 0 ? colors.trim : PALETTE.leafLight,
            x: 0.13,
            y: -0.08,
            z: end,
          },
        );
      }
      return limb('torso', parts);
    }
    case 'creel':
      return limb('torso', creel());
    case 'basket':
      return inHand('left-forearm', [
        {
          geometry: turned(
            [
              [0.1, -0.2],
              [0.17, -0.06],
              [0.15, -0.05],
            ],
            8,
          ),
          color: PALETTE.straw,
        },
        {
          geometry: new TorusGeometry(0.13, 0.012, 4, 8, Math.PI),
          color: PALETTE.strawShade,
          y: -0.06,
        },
        ...[-0.07, 0.06].map((x, index) => ({
          geometry: lump(0.07, 0.07, 0.07),
          color: index ? PALETTE.leafGreen : '#D9553A',
          x,
          y: -0.05,
          z: index * 0.05,
        })),
      ]);
    case 'bag':
      return inHand('right-forearm', [
        { geometry: new BoxGeometry(0.2, 0.22, 0.09), color: colors.hat, y: -0.18 },
        { geometry: new TorusGeometry(0.06, 0.01, 4, 7, Math.PI), color: colors.hat, y: -0.06 },
      ]);
    case 'broom':
      return inHand('right-forearm', createBroom());
    case 'rake':
      return inHand('right-forearm', createSaltRake());
    case 'can':
      return inHand('right-forearm', createWateringCan());
    case 'weaving':
      return [...limb('torso', wovenInLap()), ...inHand('right-forearm', wovenStrip())];
    case 'ring': {
      const colors = RING_COLORS[Math.floor(look.build * 1000) % RING_COLORS.length];
      return limb(
        'torso',
        swimRingParts(colors ?? RING_COLORS[0]).map((part) => ({ ...part, y: RING_WAIST })),
      );
    }
    case 'fan':
      return inHand('right-forearm', [
        { geometry: tube([0, 0, 0], [0, -0.08, -0.1], 0.012, 4), color: PALETTE.bambooOld },
        {
          geometry: new CylinderGeometry(0.12, 0.12, 0.012, 10).rotateZ(Math.PI / 2),
          color: PALETTE.straw,
          y: -0.12,
          z: -0.18,
        },
      ]);
    case 'bowl':
      return inHand('left-forearm', [
        {
          geometry: turned(
            [
              [0.03, -0.03],
              [0.08, 0.03],
              [0.07, 0.035],
            ],
            9,
          ).rotateX(1.4),
          color: WHITE,
          z: -0.07,
        },
      ]);
    case 'ladle':
      return inHand('right-forearm', [
        { geometry: tube([0, 0.12, 0.05], [0, -0.42, -0.2], 0.014, 5), color: PALETTE.wood },
        { geometry: lump(0.055, 0.035, 0.055, 0), color: PALETTE.steel, y: -0.43, z: -0.2 },
      ]);
    case 'tray':
      return limb('torso', [
        {
          geometry: new CylinderGeometry(0.24, 0.21, 0.03, 12),
          color: PALETTE.steel,
          y: 0.13,
          z: -0.42,
        },
        ...[
          [-0.1, -0.46, '#D98C3A'],
          [0.1, -0.44, '#E2572B'],
          [0, -0.32, '#CFE08A'],
        ].map(([x, z, color]) => ({
          geometry: turned(
            [
              [0.04, 0],
              [0.085, 0.05],
              [0, 0.07],
            ],
            7,
          ),
          color: color as string,
          x: x as number,
          y: 0.145,
          z: z as number,
        })),
      ]);
    case 'microphone':
      return inHand('right-forearm', [
        { geometry: tube([0, 0, 0.03], [0, -0.06, -0.12], 0.018, 5, 0.024), color: DARK },
        { geometry: lump(0.034, 0.034, 0.034, 0), color: PALETTE.steel, y: -0.07, z: -0.14 },
      ]);
    case 'incense':
      return inHand('right-forearm', [
        ...[-1, 0, 1].map((side) => ({
          geometry: tube([0.05, 0, -0.04], [0.05 + side * 0.03, -0.12, -0.42], 0.008, 3),
          color: '#8A5A3A',
        })),
        { geometry: lump(0.045, 0.014, 0.014, 0), color: '#FF8A3C', x: 0.05, y: -0.12, z: -0.42 },
      ]);
    case 'mallet':
      return inHand('right-forearm', [
        { geometry: tube([0, 0, 0.04], [0, -0.06, -0.24], 0.012, 5), color: PALETTE.woodDark },
        { geometry: lump(0.036, 0.036, 0.042, 0), color: '#B5483C', y: -0.065, z: -0.25 },
      ]);
    case 'oar':
      // From the fist back over the stern and into the water; an arm's swing moves the blade.
      return inHand('right-forearm', [
        {
          geometry: tube([-0.05, -0.15, -0.02], [0.8, 2.2, 0.3], 0.024, 5),
          color: PALETTE.bambooOld,
        },
        { geometry: lump(0.1, 0.34, 0.04, 0), color: PALETTE.wood, x: 0.9, y: 2.45, z: 0.34 },
      ]);
  }
}
