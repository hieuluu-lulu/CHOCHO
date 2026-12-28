import { BoxGeometry } from 'three';
import type { PropBuilder } from '../WorldBuilder';

/** One stroke of a letter: a line from `[x1, y1]` to `[x2, y2]`, as drawn by a reader. */
type Stroke = readonly [x1: number, y1: number, x2: number, y2: number];

/** Width of a letter where its height is 1, measured between the middles of its outer strokes. */
const W = 0.6;
/** Dot below (dấu nặng). */
const DOT_BELOW: Stroke = [W / 2, -0.32, W / 2, -0.32];
/** The horn of Ơ and Ư, and what else sits on a letter: hat and breve, each in two strokes. */
const HORN: Stroke = [W, 1, W * 1.3, 1.22];
const HAT: readonly Stroke[] = [
  [W * 0.12, 1.24, W / 2, 1.5],
  [W / 2, 1.5, W * 0.88, 1.24],
];
const BREVE: readonly Stroke[] = [
  [W * 0.16, 1.44, W / 2, 1.24],
  [W / 2, 1.24, W * 0.84, 1.44],
];
/** The tones, over a bare letter and beside a hat or breve. */
const GRAVE: Stroke = [W * 0.18, 1.48, W * 0.58, 1.26];
const GRAVE_BESIDE: Stroke = [W * 0.92, 1.62, W * 1.24, 1.42];
const ACUTE: Stroke = [W * 0.42, 1.26, W * 0.82, 1.48];
const ACUTE_BESIDE: Stroke = [W * 0.96, 1.42, W * 1.28, 1.62];
/** Dấu hỏi, a small hook, and dấu ngã, a wave. */
const HOOK: readonly Stroke[] = [
  [W * 0.3, 1.52, W * 0.66, 1.52],
  [W * 0.66, 1.52, W * 0.5, 1.26],
];
const TILDE: readonly Stroke[] = [
  [W * 0.1, 1.28, W * 0.38, 1.44],
  [W * 0.38, 1.44, W * 0.62, 1.3],
  [W * 0.62, 1.3, W * 0.9, 1.46],
];
/** The marks that Unicode takes a Vietnamese capital apart into. */
const MARK = {
  grave: '\u0300',
  acute: '\u0301',
  hat: '\u0302',
  tilde: '\u0303',
  breve: '\u0306',
  hook: '\u0309',
  horn: '\u031b',
  dot: '\u0323',
} as const;

/** Block capitals for the signs of the neighbourhood; accents are put on them as needed. */
const LETTERS: Readonly<Record<string, readonly Stroke[] | undefined>> = {
  A: [
    [0, 0, W / 2, 1],
    [W, 0, W / 2, 1],
    [W * 0.2, 0.34, W * 0.8, 0.34],
  ],
  B: [
    [0, 0, 0, 1],
    [0, 1, W * 0.8, 1],
    [W * 0.8, 0.5, W * 0.8, 1],
    [0, 0.5, W, 0.5],
    [W, 0, W, 0.5],
    [0, 0, W, 0],
  ],
  C: [
    [0, 0, 0, 1],
    [0, 1, W, 1],
    [0, 0, W, 0],
  ],
  D: [
    [0, 0, 0, 1],
    [0, 1, W * 0.7, 1],
    [0, 0, W * 0.7, 0],
    [W, 0.2, W, 0.8],
    [W * 0.7, 1, W, 0.8],
    [W * 0.7, 0, W, 0.2],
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
  E: [
    [0, 0, 0, 1],
    [0, 1, W, 1],
    [0, 0.5, W * 0.8, 0.5],
    [0, 0, W, 0],
  ],
  G: [
    [0, 0, 0, 1],
    [0, 1, W, 1],
    [0, 0, W, 0],
    [W, 0, W, 0.5],
    [W * 0.45, 0.5, W, 0.5],
  ],
  H: [
    [0, 0, 0, 1],
    [W, 0, W, 1],
    [0, 0.5, W, 0.5],
  ],
  I: [[W / 2, 0, W / 2, 1]],
  K: [
    [0, 0, 0, 1],
    [0, 0.45, W, 1],
    [W * 0.25, 0.56, W, 0],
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
  N: [
    [0, 0, 0, 1],
    [W, 0, W, 1],
    [0, 1, W, 0],
  ],
  O: [
    [0, 0, 0, 1],
    [W, 0, W, 1],
    [0, 0, W, 0],
    [0, 1, W, 1],
  ],
  P: [
    [0, 0, 0, 1],
    [0, 1, W, 1],
    [W, 0.5, W, 1],
    [0, 0.5, W, 0.5],
  ],
  Q: [
    [0, 0, 0, 1],
    [W, 0, W, 1],
    [0, 0, W, 0],
    [0, 1, W, 1],
    [W * 0.6, 0.25, W * 1.15, -0.14],
  ],
  R: [
    [0, 0, 0, 1],
    [0, 1, W, 1],
    [W, 0.5, W, 1],
    [0, 0.5, W, 0.5],
    [W * 0.4, 0.5, W, 0],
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
  U: [
    [0, 0, 0, 1],
    [W, 0, W, 1],
    [0, 0, W, 0],
  ],
  V: [
    [0, 1, W / 2, 0],
    [W, 1, W / 2, 0],
  ],
  X: [
    [0, 0, W, 1],
    [0, 1, W, 0],
  ],
  Y: [
    [0, 1, W / 2, 0.5],
    [W, 1, W / 2, 0.5],
    [W / 2, 0, W / 2, 0.5],
  ],
  // The figures of a year over a front door.
  0: [
    [0, 0, 0, 1],
    [W, 0, W, 1],
    [0, 1, W, 1],
    [0, 0, W, 0],
  ],
  1: [
    [W * 0.6, 0, W * 0.6, 1],
    [W * 0.2, 0.74, W * 0.6, 1],
  ],
  2: [
    [0, 1, W, 1],
    [W, 0.5, W, 1],
    [0, 0.5, W, 0.5],
    [0, 0, 0, 0.5],
    [0, 0, W, 0],
  ],
  3: [
    [0, 1, W, 1],
    [W, 0, W, 1],
    [W * 0.2, 0.5, W, 0.5],
    [0, 0, W, 0],
  ],
  4: [
    [0, 0.4, 0, 1],
    [0, 0.4, W, 0.4],
    [W * 0.8, 0, W * 0.8, 1],
  ],
  5: [
    [0, 1, W, 1],
    [0, 0.5, 0, 1],
    [0, 0.5, W, 0.5],
    [W, 0, W, 0.5],
    [0, 0, W, 0],
  ],
  6: [
    [0, 1, W, 1],
    [0, 0, 0, 1],
    [0, 0.5, W, 0.5],
    [W, 0, W, 0.5],
    [0, 0, W, 0],
  ],
  7: [
    [0, 1, W, 1],
    [W * 0.4, 0, W, 1],
  ],
  8: [
    [0, 0, 0, 1],
    [W, 0, W, 1],
    [0, 1, W, 1],
    [0, 0.5, W, 0.5],
    [0, 0, W, 0],
  ],
  9: [
    [0, 0.5, 0, 1],
    [W, 0, W, 1],
    [0, 1, W, 1],
    [0, 0.5, W, 0.5],
    [0, 0, W, 0],
  ],
};

/** The strokes of a capital with whatever is on, beside and under it. */
function strokesOf(character: string): readonly Stroke[] {
  const [letter = '', ...marks] = Array.from(character.normalize('NFD'));
  const strokes = LETTERS[letter];
  if (!strokes) throw new Error(`No letter shape for "${character}"`);
  const has = (mark: string): boolean => marks.includes(mark);
  const crowned = has(MARK.hat) || has(MARK.breve);
  return [
    ...strokes,
    ...(has(MARK.hat) ? HAT : []),
    ...(has(MARK.breve) ? BREVE : []),
    ...(has(MARK.horn) ? [HORN] : []),
    ...(has(MARK.grave) ? [crowned ? GRAVE_BESIDE : GRAVE] : []),
    ...(has(MARK.acute) ? [crowned ? ACUTE_BESIDE : ACUTE] : []),
    // Over a hat these two sit higher up.
    ...(has(MARK.hook) ? raised(HOOK, crowned ? 0.34 : 0) : []),
    ...(has(MARK.tilde) ? raised(TILDE, crowned ? 0.34 : 0) : []),
    ...(has(MARK.dot) ? [DOT_BELOW] : []),
  ];
}

function raised(strokes: readonly Stroke[], by: number): readonly Stroke[] {
  return strokes.map(([x1, y1, x2, y2]) => [x1, y1 + by, x2, y2 + by]);
}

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
      for (const [x1, y1, x2, y2] of strokesOf(character)) {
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
