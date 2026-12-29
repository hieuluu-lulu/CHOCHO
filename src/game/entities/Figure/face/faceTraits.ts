import { Color } from 'three';
import type { FaceLook } from '../../../../data/faceLooks';

/** What a painted face has of whoever it belongs to. A `FigureLook` is one. */
export interface FaceStyle {
  readonly face: Pick<FaceLook, 'eyes' | 'brows' | 'mouth' | 'beard' | 'blush' | 'marks'>;
  readonly colors: Readonly<Record<'skin' | 'blush' | 'eye' | 'hair' | 'mouth' | 'tongue', string>>;
}

/** The skin of whoever has not shaved, from ear to ear below the nose. */
export function stubbleOf({ skin, hair }: Pick<FaceStyle['colors'], 'skin' | 'hair'>): string {
  return `#${new Color(skin).lerp(new Color(hair), 0.3).getHexString()}`;
}

/**
 * How finely a face is painted: as one that is seen from close by, or as one of many in a crowd,
 * for about a quarter of the points. Each is how many points a patch has across and up; what is
 * null is left out.
 */
type Grain = Readonly<
  Record<
    | ('puff' | 'blush' | 'eye' | 'shine' | 'glimmer' | 'lid' | 'lash' | 'tear' | 'brow')
    | ('gape' | 'teeth' | 'clench' | 'lip' | 'tongue' | 'sweat' | 'glint'),
    readonly [across: number, up: number] | null
  >
>;

export const GRAINS = {
  fine: {
    ...{ puff: [9, 9], blush: [13, 5], eye: [15, 3], shine: [9, 3], glimmer: [7, 3] },
    ...{ lid: [15, 3], lash: [4, 2], tear: [5, 6], brow: [11, 3] },
    ...{ gape: [17, 3], teeth: [7, 2], clench: [13, 3], lip: [17, 3], tongue: [9, 4] },
    ...{ sweat: [7, 6], glint: [5, 3] },
  },
  plain: {
    ...{ puff: null, blush: [7, 3], eye: [9, 3], shine: [5, 3], glimmer: null },
    ...{ lid: [9, 2], lash: null, tear: [3, 4], brow: [6, 2] },
    ...{ gape: [9, 3], teeth: [4, 2], clench: null, lip: [9, 2], tongue: [5, 3] },
    ...{ sweat: [5, 4], glint: null },
  },
} as const satisfies Record<string, Grain>;

export type FaceGrain = keyof typeof GRAINS;

/** Half the width and height of an open eye. */
export const EYES: Readonly<Record<FaceLook['eyes']['kind'], readonly [number, number]>> = {
  round: [0.047, 0.066],
  almond: [0.052, 0.049],
  narrow: [0.047, 0.036],
  smiling: [0.047, 0.056],
};

interface MouthTrait {
  /** Where the teeth are on either side, from -1 at one corner to 1 at the other. */
  readonly teeth: readonly [readonly [number, number], readonly [number, number]];
  /** The lips, if they are to be seen: their colour, and how much thicker they are than a line. */
  readonly lips?: { readonly color: string; readonly thick: number };
  /** One corner is always a little higher than the other one. */
  readonly skew?: number;
}

/** A row without a gap. */
const ROW = [
  [-0.8, 0],
  [0, 0.8],
] as const;

export const MOUTHS: Readonly<Record<FaceLook['mouth'], MouthTrait>> = {
  // A gap that no tooth has grown into yet.
  grin: {
    teeth: [
      [-0.8, -0.03],
      [0.07, 0.8],
    ],
  },
  // One of them was lost to a guava.
  gapped: {
    teeth: [
      [-0.8, -0.04],
      [0.36, 0.8],
    ],
  },
  smile: { teeth: ROW },
  lips: { teeth: ROW, lips: { color: '#C2424A', thick: 1.9 } },
  smirk: { teeth: ROW, skew: 0.6 },
  // Red from chewing, and few teeth.
  betel: {
    teeth: [
      [-0.34, -0.08],
      [0.2, 0.42],
    ],
    lips: { color: '#A92C2A', thick: 1.8 },
  },
};
