import { Color, DoubleSide, Mesh, MeshToonMaterial, type DataTexture } from 'three';
import { SOAK, type SoakLevel } from '../../../data/ditch';
import { BODY_ORDER } from '../celShading';
import { createGreens, createSplats, shirtRadius } from '../Cloth/soakShapes';
import type { Figure } from '../Figure/Figure';
import type { Dye } from '../Figure/FigureSkin';

/** Wet cloth is darker, and what has been in the mud is browner: so much of this colour in it. */
const [WATER, MUD] = [new Color('#1F2A2C'), new Color('#4C3A22')];
const TINTS: Readonly<Record<SoakLevel, readonly [water: number, mud: number]>> = {
  0: [0, 0],
  1: [0.12, 0.03],
  2: [0.27, 0.07],
  3: [0.3, 0.2],
  4: [0.32, 0.22],
};
const TORSO_DEPTH = 0.85;
const [torso, thigh, shin] = [
  shirtRadius,
  (): number => 0.117,
  (y: number): number => 0.07 + Math.min(y, 0) * 0.06,
];
/** Where the mud has got: on one shoulder, a hip, the belly, down both legs. Not on the seat. */
const SPLATS = [
  {
    bone: 'torso',
    radiusAt: torso,
    depth: TORSO_DEPTH,
    at: [
      { at: 0.72, y: 0.27, size: 0.052, seed: 1.1 },
      { at: -1.25, y: 0.2, size: 0.08, seed: 3.4 },
      { at: 2.55, y: 0.17, size: 0.085, seed: 5.2 },
      { at: 3.7, y: 0.26, size: 0.052, seed: 0.4 },
      { at: 1.6, y: 0.12, size: 0.055, seed: 2.2 },
    ],
  },
  {
    bone: 'left-leg',
    radiusAt: thigh,
    depth: 1,
    at: [{ at: -2.2, y: -0.08, size: 0.052, seed: 4.1 }],
  },
  {
    bone: 'right-leg',
    radiusAt: thigh,
    depth: 1,
    at: [{ at: 1.7, y: -0.075, size: 0.056, seed: 0.9 }],
  },
  {
    bone: 'left-shin',
    radiusAt: shin,
    depth: 1,
    at: [{ at: 2.7, y: -0.07, size: 0.036, seed: 2.9 }],
  },
  {
    bone: 'right-shin',
    radiusAt: shin,
    depth: 1,
    at: [{ at: 3.6, y: -0.1, size: 0.04, seed: 5.9 }],
  },
] as const;

/** Whatever somebody brings along out of a ditch: made the first time that they fall into one. */
export class SoakedLook {
  readonly #material: MeshToonMaterial;
  readonly #mud: readonly Mesh[];
  readonly #greens: Mesh;

  constructor(figure: Figure, tones: DataTexture) {
    this.#material = new MeshToonMaterial({
      ...{ vertexColors: true, gradientMap: tones, side: DoubleSide },
    });
    const piece = (name: string, shape: Mesh['geometry']): Mesh => {
      const mesh = new Mesh(shape, this.#material);
      mesh.name = name;
      mesh.renderOrder = BODY_ORDER;
      mesh.visible = false;
      return mesh;
    };
    this.#mud = SPLATS.map(({ bone, at, radiusAt, depth }) => {
      const mud = piece('mud', createSplats(at, radiusAt, depth));
      figure.attach(bone, mud);
      return mud;
    });
    this.#greens = piece('greens', createGreens());
    figure.attach('head', this.#greens);
  }

  show(level: SoakLevel): void {
    for (const mud of this.#mud) mud.visible = level >= SOAK.muddy;
    this.#greens.visible = level === SOAK.green;
  }

  /** The light of a lamp they stand in. */
  setLight(light: Color): void {
    this.#material.color.copy(light);
  }
}

const mixed = new Color();
/** Clothes of these colours, as wet as that. */
export function soaked(dye: Dye, level: SoakLevel): Dye {
  if (level === SOAK.dry) return dye;
  const [water, mud] = TINTS[level];
  const wet = (color: string): string =>
    `#${mixed.set(color).lerp(WATER, water).lerp(MUD, mud).getHexString()}`;
  return {
    ...dye,
    ...(dye.shirt !== undefined && { shirt: wet(dye.shirt) }),
    ...(dye.shorts !== undefined && { shorts: wet(dye.shorts) }),
  };
}
