import { ConeGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { FeastDish } from '../../../data/feast';
import type { PropBuilder } from '../WorldBuilder';
import { lump } from './streetLife';
import { turned } from './shapes';

interface At {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A dish of the feast on its plate, about 0.4 m across. */
export function addDish(prop: PropBuilder, dish: FeastDish, at: At): void {
  DISHES[dish](prop, at);
}

const from = ({ x, y, z }: At, dx: number, dy: number, dz: number): At => ({
  x: x + dx,
  y: y + dy,
  z: z + dz,
});

function plate(prop: PropBuilder, at: At, radius: number, color: string = PALETTE.wallWhite): void {
  prop.shape(
    turned(
      [
        [radius * 0.6, 0],
        [radius, 0.03],
        [radius * 0.7, 0.018],
        [0, 0.018],
      ],
      10,
    ),
    color,
    at,
  );
}

function bowl(prop: PropBuilder, at: At, radius: number, color: string, filling: string): void {
  prop.shape(
    turned(
      [
        [radius * 0.5, 0],
        [radius, radius * 0.7],
        [radius * 0.9, radius * 0.7],
      ],
      10,
    ),
    color,
    at,
  );
  prop.shape(
    new CylinderGeometry(radius * 0.88, radius * 0.88, 0.012, 10),
    filling,
    from(at, 0, radius * 0.6, 0),
  );
}

const DISHES: Readonly<Record<FeastDish, (prop: PropBuilder, at: At) => void>> = {
  /** Gà luộc: golden, whole, on a bed of lime leaves. */
  chicken(prop, at) {
    plate(prop, at, 0.23);
    prop.shape(lump(0.13, 0.085, 0.16), '#E8B94A', from(at, 0, 0.1, 0));
    for (const side of [-1, 1]) {
      prop.shape(lump(0.045, 0.05, 0.085), '#DDA93C', from(at, side * 0.12, 0.09, 0.05));
      prop.shape(
        new CylinderGeometry(0.012, 0.022, 0.13, 5).rotateX(1),
        '#E8B94A',
        from(at, side * 0.06, 0.13, 0.17),
      );
    }
    for (const angle of [0.4, 1.9, 3.4, 5])
      prop.shape(
        lump(0.05, 0.012, 0.03),
        PALETTE.leafGreen,
        from(at, Math.cos(angle) * 0.18, 0.035, Math.sin(angle) * 0.18),
      );
  },
  /** Chả giò: a stack of fried rolls. */
  rolls(prop, at) {
    plate(prop, at, 0.2);
    for (const [row, count] of [4, 3, 2].entries())
      for (let index = 0; index < count; index += 1)
        prop.shape(
          new CylinderGeometry(0.03, 0.03, 0.2, 6).rotateX(Math.PI / 2),
          index % 2 ? '#C9792E' : '#D98C3A',
          from(at, (index - (count - 1) / 2) * 0.065, 0.05 + row * 0.05, 0),
        );
  },
  /** Thịt kho hột vịt: pork and eggs in a clay pot. */
  pork(prop, at) {
    bowl(prop, at, 0.17, PALETTE.clayJar, '#7A3F1C');
    for (const [dx, dz, egg] of [
      [-0.06, -0.05, true],
      [0.07, 0.04, true],
      [0.05, -0.07, false],
      [-0.07, 0.06, false],
      [0, 0.01, false],
    ] as const)
      prop.shape(
        egg ? lump(0.04, 0.035, 0.045) : lump(0.045, 0.03, 0.04),
        egg ? '#E9C9A0' : '#9A4A26',
        from(at, dx, 0.12, dz),
      );
  },
  /** Canh khổ qua: bitter melon rings in a clear soup. */
  soup(prop, at) {
    bowl(prop, at, 0.18, '#9FC4D4', '#DDE3B0');
    for (const angle of [0.2, 1.7, 3.1, 4.6])
      prop.shape(
        new TorusGeometry(0.036, 0.018, 4, 7).rotateX(Math.PI / 2),
        '#7FB04A',
        from(at, Math.cos(angle) * 0.09, 0.12, Math.sin(angle) * 0.09),
      );
  },
  /** Xôi gấc: red sticky rice, turned out of its mould. */
  rice(prop, at) {
    plate(prop, at, 0.19);
    prop.shape(new CylinderGeometry(0.09, 0.14, 0.1, 9), '#E2572B', from(at, 0, 0.07, 0));
    prop.shape(lump(0.09, 0.03, 0.09), '#EA6A36', from(at, 0, 0.13, 0));
  },
  /** Gỏi: a heap of green papaya, herbs and peanuts. */
  salad(prop, at) {
    plate(prop, at, 0.21);
    prop.shape(lump(0.15, 0.08, 0.14), '#CFE08A', from(at, 0, 0.06, 0));
    for (const [dx, dz, color] of [
      [0.05, 0.05, '#E2572B'],
      [-0.07, 0.02, PALETTE.leafGreen],
      [0.02, -0.08, PALETTE.leafGreen],
      [-0.02, 0.03, '#E9C9A0'],
    ] as const)
      prop.shape(lump(0.035, 0.02, 0.035), color, from(at, dx, 0.13, dz));
  },
};

/** Trái cây: five kinds of fruit piled up for the altar. */
export function addFruit(prop: PropBuilder, at: At): void {
  prop.shape(
    turned(
      [
        [0.1, 0],
        [0.05, 0.07],
        [0.24, 0.15],
        [0, 0.13],
      ],
      9,
    ),
    PALETTE.paperRed,
    at,
  );
  for (const [dx, dy, dz, size, color] of [
    [-0.09, 0.22, 0.05, 0.09, '#F0A23A'],
    [0.1, 0.22, 0.04, 0.09, '#8FB84A'],
    [0, 0.22, -0.1, 0.085, '#C9364A'],
    [0.02, 0.33, 0.01, 0.1, '#E9D24F'],
    [-0.13, 0.2, -0.07, 0.065, '#8E4A8A'],
  ] as const)
    prop.shape(lump(size), color, from(at, dx, dy, dz));
  for (let leaf = 0; leaf < 5; leaf += 1)
    prop.shape(
      new ConeGeometry(0.025, 0.16, 4)
        .translate(0, 0.08, 0)
        .rotateX(0.5)
        .rotateY(leaf * 1.26),
      PALETTE.leafGreen,
      from(at, 0.02, 0.4, 0.01),
    );
}
