import { IcosahedronGeometry, type BufferGeometry } from 'three';
import type { AnimalKind } from '../../../data/animals';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { Facets } from '../../world/kit/facets';
import { faceted, tube, type Point } from '../../world/kit/shapes';

/** How a part follows the animal: which way of moving in `FaunaView` it is given. */
export type PartRole = 'body' | 'head' | 'tail' | 'leg' | 'wing';

/** One rigid part, drawn once for every place an animal has it at. */
export interface AnimalPart {
  readonly role: PartRole;
  /** In the part's own coordinates, its joint at the origin. */
  readonly geometry: BufferGeometry;
  /** Where the joints are on the animal. Legs step in turn; wings are the left and the right one. */
  readonly joints: readonly Point[];
}

/** A faceted egg with the given half-axes. */
const egg = (x: number, y: number, z: number, detail = 1): BufferGeometry =>
  faceted(new IcosahedronGeometry(1, detail).scale(x, y, z));

function merge(parts: readonly ColoredPart[]): BufferGeometry {
  const geometry = mergeColoredParts(parts);
  geometry.deleteAttribute('uv');
  return geometry;
}

/** A flat blade along +X that can be seen from above and from below. */
function wing(length: number, width: number, color: string, tip: string): BufferGeometry {
  const blade = (from: number, to: number, wide: number, narrow: number): BufferGeometry => {
    const facets = new Facets();
    for (const behind of [-1, 1]) {
      facets.quad(
        [from, 0, -wide * 0.4],
        [to, 0, -narrow * 0.4],
        [to, 0, narrow * 0.6],
        [from, 0, wide * 0.6],
        [(from + to) / 2, behind, 0],
      );
    }
    return facets.build();
  };
  return merge([
    { geometry: blade(0, length * 0.6, width, width * 0.9), color },
    { geometry: blade(length * 0.6, length, width * 0.9, width * 0.35), color: tip },
  ]);
}

/** Con trâu: a water buffalo with wide horns, its head towards -Z. */
function buffalo(): readonly AnimalPart[] {
  const { buffalo: hide, buffaloShade: shade } = PALETTE;
  const back = 1.08;
  const body = merge([
    { geometry: egg(0.5, 0.47, 1.02), color: hide, y: back },
    // The hump of the shoulders and the bony hips.
    { geometry: egg(0.4, 0.36, 0.42), color: hide, y: back + 0.2, z: -0.6 },
    { geometry: egg(0.42, 0.32, 0.4), color: hide, y: back + 0.16, z: 0.68 },
  ]);

  const head: ColoredPart[] = [
    { geometry: tube([0, 0, 0.1], [0, 0, -0.84], 0.3, 7, 0.2), color: hide },
    { geometry: egg(0.21, 0.24, 0.32), color: hide, z: -0.92 },
    { geometry: egg(0.15, 0.14, 0.17), color: shade, y: -0.12, z: -1.18 },
  ];
  for (const side of [-1, 1]) {
    head.push(
      {
        geometry: egg(0.035, 0.035, 0.035, 0),
        color: PALETTE.rubber,
        x: side * 0.19,
        y: 0.04,
        z: -1.03,
      },
      { geometry: egg(0.17, 0.05, 0.09), color: shade, x: side * 0.33, y: 0.08, z: -0.8 },
    );
    // Horns that sweep out, back and in again: a crescent.
    const horn: readonly Point[] = [
      [side * 0.13, 0.2, -0.84],
      [side * 0.45, 0.27, -0.72],
      [side * 0.62, 0.36, -0.48],
      [side * 0.5, 0.46, -0.24],
    ];
    horn.slice(1).forEach((to, index) => {
      const from = horn[index] ?? to;
      const thin = Math.max(0.055 - index * 0.022, 0.01);
      head.push({
        geometry: tube(from, to, 0.075 - index * 0.02, 5, thin),
        color: PALETTE.gateCharcoal,
      });
    });
  }

  const leg = merge([
    { geometry: tube([0, 0.1, 0], [0, -0.5, 0], 0.17, 6, 0.1), color: hide },
    { geometry: tube([0, -0.5, 0], [0, -0.95, 0], 0.09, 6, 0.1), color: shade },
  ]);
  const tail = merge([
    { geometry: tube([0, 0, 0], [0, -0.66, 0.12], 0.035, 4, 0.02), color: shade },
    { geometry: egg(0.05, 0.11, 0.05, 0), color: PALETTE.gateCharcoal, y: -0.72, z: 0.13 },
  ]);
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: merge(head), joints: [[0, back + 0.1, -0.7]] },
    { role: 'tail', geometry: tail, joints: [[0, back + 0.2, 1.02]] },
    {
      role: 'leg',
      geometry: leg,
      joints: [
        [-0.28, 0.95, -0.66],
        [0.28, 0.95, -0.66],
        [0.28, 0.95, 0.66],
        [-0.28, 0.95, 0.66],
      ],
    },
  ];
}

/** Con gà: a hen, or with a fuller tail and in other colours a rooster. */
function chicken(): readonly AnimalPart[] {
  const feather = PALETTE.wallWhite;
  const tail = new Facets();
  for (const lift of [0.02, 0.09, 0.15]) {
    for (const behind of [-1, 1]) {
      tail.triangle(
        [0, 0.24, 0.1],
        [0, 0.2 + lift, 0.17],
        [0, 0.31 + lift, 0.27 - lift * 0.3],
        [behind, 0.3, 0.2],
      );
    }
  }
  const body = merge([
    { geometry: egg(0.115, 0.12, 0.17), color: feather, y: 0.23 },
    { geometry: egg(0.075, 0.08, 0.1), color: feather, y: 0.29, z: 0.1 },
    { geometry: tail.build(), color: PALETTE.soil },
  ]);
  const head = merge([
    { geometry: tube([0, -0.04, 0.03], [0, 0.11, -0.04], 0.065, 6, 0.04), color: feather },
    { geometry: egg(0.05, 0.055, 0.058), color: feather, y: 0.14, z: -0.05 },
    { geometry: tube([0, 0.135, -0.09], [0, 0.12, -0.15], 0.02, 4, 0.003), color: PALETTE.gold },
    { geometry: egg(0.012, 0.035, 0.045, 0), color: PALETTE.paperRed, y: 0.2, z: -0.05 },
    { geometry: egg(0.012, 0.026, 0.016, 0), color: PALETTE.paperRed, y: 0.09, z: -0.105 },
    { geometry: egg(0.052, 0.01, 0.01, 0), color: PALETTE.rubber, y: 0.15, z: -0.075 },
  ]);
  const leg = merge([
    { geometry: tube([0, 0.02, 0], [0, -0.14, 0], 0.012, 4), color: PALETTE.gold },
    { geometry: tube([0, -0.135, 0.02], [0, -0.135, -0.06], 0.012, 4), color: PALETTE.gold },
  ]);
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: head, joints: [[0, 0.27, -0.11]] },
    {
      role: 'leg',
      geometry: leg,
      joints: [
        [-0.05, 0.145, 0.01],
        [0.05, 0.145, 0.01],
      ],
    },
    {
      role: 'wing',
      geometry: wing(0.2, 0.15, feather, feather),
      joints: [
        [-0.09, 0.27, -0.05],
        [0.09, 0.27, -0.05],
      ],
    },
  ];
}

/** Con vịt: a white duck with an orange bill and feet. */
function duck(): readonly AnimalPart[] {
  const feather = PALETTE.cloud;
  const orange = PALETTE.warningOrange;
  const body = merge([
    { geometry: egg(0.13, 0.11, 0.21), color: feather, y: 0.17 },
    { geometry: egg(0.06, 0.05, 0.1), color: feather, y: 0.23, z: 0.19 },
  ]);
  const head = merge([
    { geometry: tube([0, -0.05, 0.02], [0, 0.17, -0.05], 0.055, 6, 0.036), color: feather },
    { geometry: egg(0.055, 0.052, 0.07), color: feather, y: 0.19, z: -0.07 },
    { geometry: egg(0.034, 0.013, 0.05, 0), color: orange, y: 0.175, z: -0.155 },
    { geometry: egg(0.056, 0.01, 0.01, 0), color: PALETTE.rubber, y: 0.205, z: -0.09 },
  ]);
  const leg = merge([
    { geometry: tube([0, 0.02, 0], [0, -0.075, 0], 0.014, 4), color: orange },
    { geometry: egg(0.035, 0.008, 0.05, 0), color: orange, y: -0.08, z: -0.025 },
  ]);
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: head, joints: [[0, 0.2, -0.15]] },
    {
      role: 'leg',
      geometry: leg,
      joints: [
        [-0.055, 0.09, 0.01],
        [0.055, 0.09, 0.01],
      ],
    },
    {
      role: 'wing',
      geometry: wing(0.24, 0.17, feather, PALETTE.cloudShade),
      joints: [
        [-0.1, 0.22, -0.05],
        [0.1, 0.22, -0.05],
      ],
    },
  ];
}

/** Con cò: a white egret on long black legs. */
function egret(): readonly AnimalPart[] {
  const feather = PALETTE.cloud;
  const body = merge([
    { geometry: egg(0.12, 0.13, 0.25), color: feather, y: 0.56 },
    { geometry: egg(0.06, 0.05, 0.14), color: feather, y: 0.54, z: 0.24 },
  ]);
  const head = merge([
    { geometry: tube([0, -0.03, 0.03], [0, 0.18, -0.13], 0.045, 5, 0.032), color: feather },
    { geometry: tube([0, 0.17, -0.13], [0, 0.38, -0.1], 0.033, 5, 0.026), color: feather },
    { geometry: egg(0.05, 0.05, 0.075), color: feather, y: 0.4, z: -0.13 },
    { geometry: tube([0, 0.4, -0.18], [0, 0.37, -0.39], 0.02, 4, 0.004), color: PALETTE.gold },
    { geometry: egg(0.051, 0.01, 0.01, 0), color: PALETTE.rubber, y: 0.415, z: -0.16 },
  ]);
  const leg = merge([
    { geometry: tube([0, 0.03, 0], [0, -0.48, 0.02], 0.013, 4), color: PALETTE.gateCharcoal },
    { geometry: tube([0, -0.47, 0.03], [0, -0.47, -0.07], 0.012, 4), color: PALETTE.gateCharcoal },
  ]);
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: head, joints: [[0, 0.6, -0.17]] },
    {
      role: 'leg',
      geometry: leg,
      joints: [
        [-0.045, 0.48, 0.04],
        [0.045, 0.48, 0.04],
      ],
    },
    {
      role: 'wing',
      geometry: wing(0.68, 0.27, feather, PALETTE.cloudShade),
      joints: [
        [-0.08, 0.62, -0.08],
        [0.08, 0.62, -0.08],
      ],
    },
  ];
}

/** The parts of every kind of animal, at scale 1. */
export const ANIMAL_PARTS: Readonly<Record<AnimalKind, () => readonly AnimalPart[]>> = {
  buffalo,
  chicken,
  duck,
  egret,
};

/** Tints of the coats, by number; the last one of the hens is the rooster's. */
export const COATS: Readonly<Record<AnimalKind, readonly string[]>> = {
  buffalo: ['#FFFFFF'],
  chicken: ['#F4E3C8', '#C98A54', '#8D6248', '#E6B877', '#C2582E'],
  duck: ['#FFFFFF', '#FFFFFF', '#F3E9D2', '#FFFFFF', '#E9DCC0'],
  egret: ['#FFFFFF'],
};
