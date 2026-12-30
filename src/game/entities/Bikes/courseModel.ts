import {
  CylinderGeometry,
  ExtrudeGeometry,
  RingGeometry,
  Shape,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { Facets } from '../../world/kit/facets';
import { tube, type Point } from '../../world/kit/shapes';
import { bambooPole } from './archModel';

/** From the fringe inwards: the five colours of a festival flag. */
const FLAG_COLORS = [PALETTE.plasticRed, PALETTE.gold, PALETTE.leafGreen, '#3E6FB5', '#FFF6E4'];
const FLAG = { size: 0.52, pole: 2.25, teeth: 5, tooth: 0.075 } as const;

/** Cờ hội, small, on a pole of bamboo: one at either side of a gate. It flies towards +X. */
export function createGateFlag(): BufferGeometry {
  const { size, pole, teeth, tooth } = FLAG;
  const [left, top] = [0.035, pole - 0.06];
  const parts: ColoredPart[] = [
    ...bambooPole(0, 0, pole),
    { geometry: tube([0, top, 0], [size + 0.05, top + 0.02, 0], 0.011, 5), color: PALETTE.bamboo },
    // Something heavy around its foot, for whoever brushes past it.
    { geometry: new CylinderGeometry(0.09, 0.12, 0.09, 8), color: PALETTE.stone, y: 0.045 },
  ];
  FLAG_COLORS.forEach((color, index) => {
    const inset = (size * index * 0.18) / 2;
    const sheet = new Facets();
    for (const side of [-1, 1]) {
      // One laid on the other, on both sides; the cloth waves a little towards its free end.
      const z = side * (0.004 + index * 0.0025);
      const wave = (x: number): number => Math.sin((x / size) * 3.4) * 0.028;
      const columns = 4;
      for (let column = 0; column < columns; column += 1) {
        const width = size - inset * 2;
        const [x0, x1] = [0, 1].map((by) => inset + (width * (column + by)) / columns) as [
          number,
          number,
        ];
        const corner = (x: number, y: number): Point => [left + x, y, wave(x) + z];
        sheet.quad(
          corner(x0, top - inset),
          corner(x1, top - inset),
          corner(x1, top - size + inset),
          corner(x0, top - size + inset),
          [left + x0, top - size / 2, -side * 9],
        );
      }
    }
    parts.push({ geometry: sheet.build(), color });
  });
  const fringe = new Facets();
  const step = size / teeth;
  for (let index = 0; index < teeth; index += 1)
    for (const behind of [-9, 9]) {
      const [from, to] = [index * step, (index + 1) * step];
      const middle = (from + to) / 2;
      const low = top - size;
      fringe.triangle(
        [left + from, low, 0],
        [left + to, low, 0],
        [left + middle, low - tooth, 0],
        [left + middle, low, behind],
      );
      fringe.triangle(
        [left + size, top - from, 0],
        [left + size, top - to, 0],
        [left + size + tooth, top - middle, 0],
        [left + size, top - middle, behind],
      );
    }
  parts.push({ geometry: fringe.build(), color: PALETTE.plasticRed });
  return mergeColoredParts(parts);
}

/** Cuộn rơm: straw, rolled up and tied twice, on its side along X. */
export function createBale(): BufferGeometry {
  const [radius, length] = [0.3, 0.68];
  const parts: ColoredPart[] = [
    {
      geometry: new CylinderGeometry(radius, radius, length, 14).rotateZ(Math.PI / 2),
      color: PALETTE.straw,
      y: radius * 0.96,
    },
  ];
  // The end shows how it was rolled.
  for (const side of [-1, 1])
    for (const [ring, tone] of [
      [0.24, PALETTE.strawShade],
      [0.15, PALETTE.strawShade],
      [0.06, PALETTE.thatch],
    ] as const)
      parts.push({
        geometry: new TorusGeometry(ring, 0.017, 4, 14).rotateY(Math.PI / 2),
        color: tone,
        ...{ x: side * length * 0.5, y: radius * 0.96 },
      });
  for (const x of [-0.17, 0.17])
    parts.push({
      geometry: new TorusGeometry(radius + 0.004, 0.013, 5, 16).rotateY(Math.PI / 2),
      color: '#A9583A',
      ...{ x, y: radius * 0.96 },
    });
  // Ends of straw that stick out.
  const loose = new Facets();
  for (let index = 0; index < 22; index += 1) {
    const turn = index * 2.4;
    const x = ((index * 0.618) % 1) * length - length / 2;
    const at = (out: number, by: number): Point => [
      x + by,
      radius * 0.96 + Math.cos(turn + by * 3) * (radius + out),
      Math.sin(turn + by * 3) * (radius + out),
    ];
    for (const behind of [-9, 9])
      loose.triangle(at(-0.02, 0), at(-0.02, 0.035), at(0.06, 0.09), [behind, radius, 0]);
  }
  parts.push({ geometry: loose.build(), color: PALETTE.strawShade });
  return mergeColoredParts(parts);
}

/** A plump arrow that points along -Z, lying flat, its middle at the origin. */
export function createArrow(): BufferGeometry {
  const outline = [
    [0, 0.42],
    [0.36, 0.04],
    [0.15, 0.04],
    [0.15, -0.36],
    [-0.15, -0.36],
    [-0.15, 0.04],
    [-0.36, 0.04],
  ] as const;
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  const body = new ExtrudeGeometry(shape, {
    ...{ depth: 0.09, bevelEnabled: true, bevelSegments: 2 },
    ...{ bevelSize: 0.035, bevelThickness: 0.035 },
  })
    .translate(0, 0, -0.045)
    .rotateX(-Math.PI / 2);
  return mergeColoredParts([{ geometry: body, color: '#FFC52E' }]);
}

/** A ring on the ground, 1 wide: what is to be ridden through next. */
export function createNextRing(): BufferGeometry {
  return new RingGeometry(0.84, 1, 40).rotateX(-Math.PI / 2);
}
