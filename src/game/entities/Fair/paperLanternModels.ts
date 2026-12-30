import type { BufferGeometry } from 'three';
import { CylinderGeometry, Float32BufferAttribute, SphereGeometry, TorusGeometry } from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { Facets } from '../../world/kit/facets';
import { tube, turned, type Point } from '../../world/kit/shapes';

/** What a paper lantern of the fair looks like: a globe, a bulb that tapers, or a star in a hoop. */
export const PAPER_SHAPES = ['globe', 'bulb', 'star'] as const;
export type PaperShape = (typeof PAPER_SHAPES)[number];

/** From where a lantern hangs down to the middle of it. */
export const PAPER_DROP = 0.34;
/** Paper is painted white and takes the colour of its lantern; nothing else is quite white. */
const PAPER = '#FFFFFF';
const STICK = '#E8C987';
const GOLD = '#FFC93C';
const RIBS = 8;
const STAR = { radius: 0.25, waist: 0.115, thick: 0.07 } as const;

/** Half the outline of the paper from the lower end to the upper one: how wide, and how high. */
const OUTLINES = {
  globe: [
    [0.075, -0.165],
    [0.16, -0.12],
    [0.205, -0.03],
    [0.205, 0.03],
    [0.16, 0.12],
    [0.075, 0.165],
  ],
  bulb: [
    [0.05, -0.21],
    [0.09, -0.15],
    [0.15, -0.05],
    [0.19, 0.05],
    [0.175, 0.12],
    [0.08, 0.17],
  ],
} as const;

const string = (): ColoredPart => ({
  geometry: new CylinderGeometry(0.005, 0.005, 0.2, 4),
  color: STICK,
  y: -0.08,
});

/** Silk over ribs, a cap at either end and a tassel, as they hang in the old towns of the centre. */
function lampParts(shape: 'globe' | 'bulb', isNear: boolean): ColoredPart[] {
  const outline = OUTLINES[shape];
  const [low, high] = [outline[0][1], outline[5][1]];
  const cap = (y: number, radius: number): ColoredPart => ({
    geometry: new CylinderGeometry(radius, radius, 0.035, isNear ? 10 : 6),
    color: STICK,
    y: y - PAPER_DROP,
  });
  const paper: ColoredPart = {
    geometry: turned(outline, isNear ? RIBS * 2 : 8),
    color: PAPER,
    y: -PAPER_DROP,
  };
  const tassel: ColoredPart = {
    geometry: new CylinderGeometry(0.01, 0.026, 0.19, isNear ? 6 : 4),
    color: GOLD,
    y: low - 0.13 - PAPER_DROP,
  };
  const body = [string(), paper, cap(low, 0.07), cap(high, 0.085), tassel];
  if (!isNear) return body;
  const ribs = Array.from({ length: RIBS }, (_, rib): ColoredPart[] => {
    const angle = (rib / RIBS) * Math.PI * 2;
    return outline.slice(1).map(([radius, y], index): ColoredPart => {
      const [before = 0, under = 0] = outline[index] ?? [];
      const at = (out: number, up: number): Point => [
        Math.cos(angle) * (out + 0.002),
        up - PAPER_DROP,
        Math.sin(angle) * (out + 0.002),
      ];
      return { geometry: tube(at(before, under), at(radius, y), 0.004, 3), color: STICK };
    });
  });
  const bead: ColoredPart = {
    geometry: new SphereGeometry(0.024, 7, 5),
    color: GOLD,
    y: low - 0.035 - PAPER_DROP,
  };
  return [...body, bead, ...ribs.flat()];
}

/** Đèn ông sao: a star of cellophane over sticks, thick in the middle, in a hoop with a fringe. */
function starParts(isNear: boolean): ColoredPart[] {
  const corner = (index: number): Point => {
    const angle = (index / 10) * Math.PI * 2 + Math.PI / 2;
    const reach = index % 2 === 0 ? STAR.radius : STAR.waist;
    return [Math.cos(angle) * reach, Math.sin(angle) * reach, 0];
  };
  const rim = Array.from({ length: 10 }, (_, index) => corner(index));
  const film = new Facets();
  for (const side of [-1, 1]) film.fan([0, 0, side * STAR.thick], rim, [0, 0, 0]);
  const body: ColoredPart[] = [
    string(),
    { geometry: film.build(), color: PAPER, y: -PAPER_DROP },
    {
      geometry: new TorusGeometry(STAR.radius + 0.012, 0.009, isNear ? 4 : 3, isNear ? 24 : 12),
      color: GOLD,
      y: -PAPER_DROP,
    },
  ];
  if (!isNear) return body;
  // The sticks along its edges, and the fringe of paper below the hoop.
  const sticks = rim.map((from, index): ColoredPart => ({
    geometry: tube(from, corner(index + 1), 0.006, 3),
    color: STICK,
    y: -PAPER_DROP,
  }));
  const fringe = Array.from({ length: 7 }, (_, index): ColoredPart => {
    const angle = -Math.PI / 2 + ((index - 3) / 3) * 0.75;
    const [x, y] = [Math.cos(angle), Math.sin(angle)].map((at) => at * (STAR.radius + 0.02)) as [
      number,
      number,
    ];
    return {
      geometry: tube([x, y, 0], [x * 1.06, y - 0.1, 0], 0.008, 3),
      color: index % 2 ? '#E8547A' : GOLD,
      y: -PAPER_DROP,
    };
  });
  return [...body, ...sticks, ...fringe];
}

/**
 * A lantern that hangs from the origin, seen from close by or from afar. `dye` tells the material
 * which corners are paper and take the colour of the lantern: 1 there, and 0 on sticks and tassels.
 */
export function createPaperLantern(shape: PaperShape, isNear: boolean): BufferGeometry {
  const parts = shape === 'star' ? starParts(isNear) : lampParts(shape, isNear);
  const geometry = mergeColoredParts(parts);
  const tints = geometry.getAttribute('color');
  const dye = new Float32Array(tints.count);
  for (let corner = 0; corner < tints.count; corner += 1)
    dye[corner] = Math.min(tints.getX(corner), tints.getZ(corner)) > 0.99 ? 1 : 0;
  return geometry.setAttribute('dye', new Float32BufferAttribute(dye, 1));
}
