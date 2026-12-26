import { BufferGeometry, Float32BufferAttribute } from 'three';
import { MANDARIN_CONFIG } from '../../../data/mandarin';
import { ROW } from '../../pastimes/mandarin/rules';

type Line = readonly (readonly [x: number, y: number])[];

const { square } = MANDARIN_CONFIG;
const LINE = 0.022;

/** Points along part of an ellipse, counted in turns from its right end, against the clock. */
function arc(
  [x, y]: readonly [number, number],
  [wide, high]: readonly [number, number],
  from: number,
  to: number,
  parts: number,
): Line {
  return Array.from({ length: parts + 1 }, (_, part) => {
    const angle = (from + ((to - from) * part) / parts) * Math.PI * 2;
    return [x + Math.cos(angle) * wide, y + Math.sin(angle) * high] as const;
  });
}

/** Digits as a child writes them, in a box as high as 1 and as wide as 0.56, from its lower left. */
const DIGITS: readonly (readonly Line[])[] = [
  [arc([0.28, 0.5], [0.25, 0.46], 0, 1, 14)],
  [
    [
      [0.1, 0.76],
      [0.32, 0.97],
      [0.32, 0.03],
    ],
  ],
  [[...arc([0.28, 0.7], [0.23, 0.26], 0.45, -0.1, 7), [0.05, 0.04], [0.53, 0.04]]],
  [
    [
      ...arc([0.26, 0.73], [0.23, 0.23], 0.42, -0.2, 7),
      ...arc([0.26, 0.28], [0.25, 0.25], 0.2, -0.42, 8),
    ],
  ],
  [
    [
      [0.4, 0.03],
      [0.4, 0.96],
      [0.03, 0.32],
      [0.55, 0.32],
    ],
  ],
  [[[0.49, 0.95], [0.1, 0.95], [0.07, 0.56], ...arc([0.26, 0.32], [0.26, 0.28], 0.27, -0.42, 8)]],
  [[[0.42, 0.96], [0.12, 0.6], ...arc([0.28, 0.29], [0.24, 0.26], 0.42, -0.6, 12)]],
  [
    [
      [0.04, 0.95],
      [0.53, 0.95],
      [0.2, 0.03],
    ],
  ],
  [arc([0.28, 0.74], [0.2, 0.21], 0, 1, 10), arc([0.28, 0.28], [0.25, 0.25], 0, 1, 11)],
  [[...arc([0.28, 0.7], [0.24, 0.26], 0, 1, 12), [0.5, 0.6], [0.36, 0.03]]],
];
const DIGIT = { wide: 0.56, apart: 0.16 } as const;

/**
 * Strokes of chalk on the ground, as flat strips in one list of corners. `x` runs to the east and
 * `z` to the south; everything lies at height 0 and is seen from above.
 */
export class Chalk {
  readonly corners: number[] = [];

  /** One stroke; `turned` by half a turn around the origin and then moved to a spot. */
  stroke(line: Line, width: number, at = { x: 0, z: 0 }, scale = 1, turned = false): this {
    const way = turned ? -1 : 1;
    for (let part = 1; part < line.length; part += 1) {
      const [from, to] = [line[part - 1], line[part]];
      if (!from || !to) continue;
      const point = ([x, y]: readonly [number, number]): [number, number] => [
        at.x + x * scale * way,
        at.z - y * scale * way,
      ];
      const [[ax, az], [bx, bz]] = [point(from), point(to)];
      const long = Math.hypot(bx - ax, bz - az) || 1;
      // A little beyond either end, so that there is no gap at a corner.
      const [dx, dz] = [((bx - ax) / long) * (width / 2), ((bz - az) / long) * (width / 2)];
      const [x1, z1, x2, z2] = [ax - dx * 0.6, az - dz * 0.6, bx + dx * 0.6, bz + dz * 0.6];
      this.#quad([x1 + dz, z1 - dx], [x2 + dz, z2 - dx], [x2 - dz, z2 + dx], [x1 - dz, z1 + dx]);
    }
    return this;
  }

  /** A number, its middle at a spot; `turned` for whoever sits on the other side. */
  number(value: number, at: { x: number; z: number }, height: number, turned: boolean): this {
    const digits = Array.from(String(Math.max(Math.round(value), 0)), Number);
    const step = DIGIT.wide + DIGIT.apart;
    const wide = digits.length * step - DIGIT.apart;
    digits.forEach((digit, index) => {
      const [left, low] = [index * step - wide / 2, -0.5];
      for (const line of DIGITS[digit] ?? [])
        this.stroke(
          line.map(([x, y]) => [x + left, y + low] as const),
          Math.max(height * 0.13, 0.014),
          at,
          height,
          turned,
        );
    });
    return this;
  }

  #quad(...points: readonly (readonly [number, number])[]): void {
    const [a, b, c, d] = points;
    if (!a || !b || !c || !d) return;
    for (const [x, z] of [a, c, b, a, d, c]) this.corners.push(x, 0, z);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.corners, 3));
    const up = new Float32Array(this.corners.length);
    for (let corner = 1; corner < up.length; corner += 3) up[corner] = 1;
    geometry.setAttribute('normal', new Float32BufferAttribute(up, 3));
    return geometry;
  }
}

/** The board: two rows of five squares, and a half circle at either end. */
export function createBoardGeometry(): BufferGeometry {
  const chalk = new Chalk();
  const [half, high] = [(ROW / 2) * square, square];
  for (const y of [-high, 0, high])
    chalk.stroke(
      [
        [-half, y],
        [half, y],
      ],
      LINE,
    );
  for (let line = 0; line <= ROW; line += 1) {
    const x = line * square - half;
    chalk.stroke(
      [
        [x, -high],
        [x, high],
      ],
      LINE,
    );
  }
  // Drawn by hand: a bit narrower than round.
  chalk.stroke(arc([half, 0], [square * 0.95, high], -0.25, 0.25, 14), LINE);
  chalk.stroke(arc([-half, 0], [square * 0.95, high], 0.25, 0.75, 14), LINE);
  return chalk.build();
}

/** An arrow that points to the right, `size` long. */
export function createArrowGeometry(size: number): BufferGeometry {
  const [tip, wing] = [size / 2, size * 0.36];
  return new Chalk()
    .stroke(
      [
        [-tip, 0],
        [tip * 0.7, 0],
      ],
      size * 0.24,
    )
    .stroke(
      [
        [tip - wing, wing],
        [tip, 0],
        [tip - wing, -wing],
      ],
      size * 0.24,
    )
    .build();
}
