/**
 * What the pictures on the cards of bài chòi are printed with: black, a red block that never lies
 * quite where the black one does, and the paper itself, wherever something has been cut out. They
 * are paths and nothing else, so that the UI can show them and a canvas can paint them just as well.
 */
export type Ink = 'black' | 'red' | 'paper';

/** As in `matrix()` of SVG, and as in `transform` of a canvas. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

/** One stroke or one patch of a picture. */
export interface Mark {
  /** An SVG path on a sheet as large as `SHEET`. */
  readonly d: string;
  readonly ink: Ink;
  /** How thick the stroke is; what has none is filled. */
  readonly line?: number;
  /** Where it has been put, if not where it was drawn. */
  readonly at?: Matrix;
}
export type Picture = readonly Mark[];

/** How large the sheet is that a picture is drawn on; a little is left free all round. */
export const SHEET = { width: 60, height: 76 } as const;

export const INKS: Readonly<Record<Ink, string>> = {
  black: '#241a17',
  red: '#c9301f',
  paper: '#fbeecb',
};

export const black = (d: string): Mark => ({ d, ink: 'black' });
export const red = (d: string): Mark => ({ d, ink: 'red' });
export const cut = (d: string): Mark => ({ d, ink: 'paper' });
/** A stroke, by default of black. */
export const line = (d: string, width: number, ink: Ink = 'black'): Mark => ({
  ...{ d, ink },
  line: width,
});
/** A patch with a black edge. */
export const edged = (d: string, ink: Ink = 'paper', width = 2): Picture => [
  { d, ink },
  line(d, width),
];

const digits = (value: number): string => String(Math.round(value * 100) / 100);
/** A point as it is written in a path. */
export const point = (x: number, y: number): string => `${digits(x)} ${digits(y)}`;

/** A circle, or whatever is wider than it is high. */
export function oval(x: number, y: number, wide: number, high = wide): string {
  const [w, h] = [digits(wide), digits(high)];
  const [left, right] = [point(x - wide, y), point(x + wide, y)];
  return `M${left}A${w} ${h} 0 1 1 ${right}A${w} ${h} 0 1 1 ${left}Z`;
}

interface Put {
  readonly x: number;
  readonly y: number;
  readonly scale?: number;
  /** Clockwise, in degrees. */
  readonly turn?: number;
  readonly mirrored?: boolean;
}

function times(one: Matrix, other: Matrix): Matrix {
  const [a, b, c, d, e, f] = one;
  const [g, h, i, j, k, l] = other;
  return [
    ...([a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j] as const),
    ...([a * k + c * l + e, b * k + d * l + f] as const),
  ];
}

/** The same picture somewhere else: turned about where it is put, larger, or looking the other way. */
export function put(picture: Picture, { x, y, scale = 1, turn = 0, mirrored }: Put): Picture {
  const angle = (turn / 180) * Math.PI;
  const [cos, sin] = [Math.cos(angle) * scale, Math.sin(angle) * scale];
  const side = mirrored === true ? -1 : 1;
  const matrix: Matrix = [cos * side, sin * side, -sin, cos, x, y];
  return picture.map((mark) => ({ ...mark, at: mark.at ? times(matrix, mark.at) : matrix }));
}

/** The same thing at each of several spots. */
export const each = (picture: Picture, spots: readonly Put[]): Picture =>
  spots.flatMap((spot) => put(picture, spot));

/** So many of something, by their order from 0. */
export const several = (count: number, make: (index: number) => Picture): Picture =>
  Array.from({ length: count }, (_, index) => make(index)).flat();
