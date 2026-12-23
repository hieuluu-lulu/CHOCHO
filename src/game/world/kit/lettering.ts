import { BoxGeometry } from 'three';
import type { PropBuilder } from '../WorldBuilder';

/** One stroke of a letter: a line from `[x1, y1]` to `[x2, y2]`, as drawn by a reader. */
type Stroke = readonly [x1: number, y1: number, x2: number, y2: number];

/** Width of a letter where its height is 1, measured between the middles of its outer strokes. */
const W = 0.6;
const LETTER_A: readonly Stroke[] = [
  [0, 0, W / 2, 1],
  [W, 0, W / 2, 1],
  [W * 0.2, 0.34, W * 0.8, 0.34],
];
const LETTER_E: readonly Stroke[] = [
  [0, 0, 0, 1],
  [0, 1, W, 1],
  [0, 0.5, W * 0.8, 0.5],
  [0, 0, W, 0],
];
const LETTER_U: readonly Stroke[] = [
  [0, 0, 0, 1],
  [W, 0, W, 1],
  [0, 0, W, 0],
];
const LETTER_N: readonly Stroke[] = [
  [0, 0, 0, 1],
  [W, 0, W, 1],
  [0, 1, W, 0],
];
const LETTER_O: readonly Stroke[] = [
  [0, 0, 0, 1],
  [W, 0, W, 1],
  [0, 0, W, 0],
  [0, 1, W, 1],
];
/** Dot below (dấu nặng) and acute accent (dấu sắc). */
const DOT_BELOW: Stroke = [W / 2, -0.32, W / 2, -0.32];
const ACUTE: Stroke = [W * 0.42, 1.26, W * 0.82, 1.48];
/** The horn of Ơ, and the hat of Ô in its two strokes. */
const HORN: Stroke = [W, 1, W * 1.3, 1.22];
const HAT: readonly Stroke[] = [
  [W * 0.12, 1.24, W / 2, 1.5],
  [W / 2, 1.5, W * 0.88, 1.24],
];
/** The bowl of Ă, in its two strokes. */
const BREVE: readonly Stroke[] = [
  [W * 0.16, 1.44, W / 2, 1.24],
  [W / 2, 1.24, W * 0.84, 1.44],
];
/** Grave accent (dấu huyền): over a bare letter, and beside a hat. */
const GRAVE: Stroke = [W * 0.18, 1.48, W * 0.58, 1.26];
const GRAVE_BESIDE: Stroke = [W * 0.92, 1.62, W * 1.24, 1.42];

/** Block capitals, enough for the signs of the neighbourhood. Add letters as signs need them. */
const GLYPHS: Readonly<Record<string, readonly Stroke[] | undefined>> = {
  A: LETTER_A,
  À: [...LETTER_A, GRAVE],
  Ă: [...LETTER_A, ...BREVE],
  Ạ: [...LETTER_A, DOT_BELOW],
  Ầ: [...LETTER_A, ...HAT, GRAVE_BESIDE],
  C: [
    [0, 0, 0, 1],
    [0, 1, W, 1],
    [0, 0, W, 0],
  ],
  Đ: [
    [0, 0, 0, 1],
    [0, 1, W * 0.7, 1],
    [0, 0, W * 0.7, 0],
    [W, 0.2, W, 0.8],
    [W * 0.7, 1, W, 0.8],
    [W * 0.7, 0, W, 0.2],
    [-W * 0.22, 0.5, W * 0.36, 0.5],
  ],
  E: LETTER_E,
  Ê: [...LETTER_E, ...HAT],
  G: [
    [0, 0, 0, 1],
    [0, 1, W, 1],
    [0, 0, W, 0],
    [W, 0, W, 0.5],
    [W * 0.45, 0.5, W, 0.5],
  ],
  I: [[W / 2, 0, W / 2, 1]],
  È: [...LETTER_E, GRAVE],
  Ù: [...LETTER_U, GRAVE],
  H: [
    [0, 0, 0, 1],
    [W, 0, W, 1],
    [0, 0.5, W, 0.5],
  ],
  L: [
    [0, 0, 0, 1],
    [0, 0, W, 0],
  ],
  M: [
    [0, 0, 0, 1],
    [W, 0, W, 1],
    [0, 1, W / 2, 0.45],
    [W / 2, 0.45, W, 1],
  ],
  N: LETTER_N,
  O: LETTER_O,
  Ọ: [...LETTER_O, DOT_BELOW],
  Ờ: [...LETTER_O, HORN, GRAVE],
  Ó: [...LETTER_O, ACUTE],
  Ò: [...LETTER_O, GRAVE],
  Ồ: [...LETTER_O, ...HAT, GRAVE_BESIDE],
  Ô: [...LETTER_O, ...HAT],
  Ợ: [...LETTER_O, HORN, DOT_BELOW],
  P: [
    [0, 0, 0, 1],
    [0, 1, W, 1],
    [W, 0.5, W, 1],
    [0, 0.5, W, 0.5],
  ],
  S: [
    [0, 1, W, 1],
    [0, 0.5, 0, 1],
    [0, 0.5, W, 0.5],
    [W, 0, W, 0.5],
    [0, 0, W, 0],
  ],
  T: [
    [0, 1, W, 1],
    [W / 2, 0, W / 2, 1],
  ],
  R: [
    [0, 0, 0, 1],
    [0, 1, W, 1],
    [W, 0.5, W, 1],
    [0, 0.5, W, 0.5],
    [W * 0.4, 0.5, W, 0],
  ],
  U: LETTER_U,
  Ư: [...LETTER_U, HORN],
  V: [
    [0, 1, W / 2, 0],
    [W, 1, W / 2, 0],
  ],
  X: [
    [0, 0, W, 1],
    [0, 1, W, 0],
  ],
};

/** Thickness of a stroke, gap between letters and width of a space, as shares of the height. */
const STROKE = 0.17;
const GAP = 0.16;
const SPACE = 0.42;

export interface LetteringOptions {
  /** Middle of the text. */
  readonly x: number;
  /** Baseline. Accents rise about a third of the height above the letters and dip as far below. */
  readonly y: number;
  /** The face the letters stand on. */
  readonly z: number;
  /** Height of a capital letter. */
  readonly height: number;
  readonly color: string;
  /** How far the letters stand out from the face. */
  readonly depth?: number;
}

/**
 * Raised block letters, each stroke a box, on a face that looks towards -Z. Seen from there the
 * text reads from left to right, which is towards -X. Throws on a letter it has no shape for.
 */
export function addLettering(
  prop: PropBuilder,
  text: string,
  { x, y, z, height, color, depth = 0.04 }: LetteringOptions,
): void {
  const stroke = height * STROKE;
  /** Size of one unit of a stroke's coordinates: strokes are drawn along their middles. */
  const unit = height - stroke;
  const letterWidth = W * unit + stroke;
  const gap = height * GAP;
  // One entry per letter: composed, an accented capital is a single code point.
  const characters = Array.from(text.normalize('NFC'));
  const advances = characters.map((character) =>
    character === ' ' ? height * SPACE : letterWidth,
  );
  const width = advances.reduce((sum, advance) => sum + advance, 0) + gap * (characters.length - 1);

  // The reader's left is where x is largest.
  let left = x + width / 2;
  characters.forEach((character, index) => {
    if (character !== ' ') {
      const strokes = GLYPHS[character];
      if (!strokes) throw new Error(`No letter shape for "${character}"`);
      for (const [x1, y1, x2, y2] of strokes) {
        const [runX, runY] = [(x2 - x1) * unit, (y2 - y1) * unit];
        // Upright and level strokes get square ends that close the corners of a letter.
        const reach = runX === 0 || runY === 0 ? stroke : 0;
        const box = new BoxGeometry(Math.hypot(runX, runY) + reach, stroke, depth);
        box.rotateZ(Math.atan2(runY, -runX));
        prop.shape(box, color, {
          x: left - stroke / 2 - ((x1 + x2) / 2) * unit,
          y: y + stroke / 2 + ((y1 + y2) / 2) * unit,
          z: z - depth / 2,
        });
      }
    }
    left -= (advances[index] ?? 0) + gap;
  });
}
