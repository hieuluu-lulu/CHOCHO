import {
  ConeGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { ellipsoid } from '../../../utils/ellipsoid';
import type { PropBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { FAIR_TABLE_TOP } from './fairTable';
import { lump } from './streetLife';
import { tube, type Point } from './shapes';

/** Coloured rice dough, and paper. */
const DOUGH = [
  '#E8412F',
  '#F7C12E',
  '#3FA64B',
  '#F06FA0',
  '#4A86D8',
  '#F7F1E3',
  '#8B56B8',
] as const;
const dye = (index: number): string => DOUGH[index % DOUGH.length] ?? DOUGH[0];
const SKEWER = '#E3C48A';

type Kind = 'cock' | 'flower' | 'rabbit' | 'fish';
const KINDS: readonly Kind[] = ['cock', 'flower', 'fish', 'rabbit'];

/** A piece of dough, rolled smooth. */
const roll = (x: number, y: number, z: number): BufferGeometry => ellipsoid(x, y, z);

/** Tò he: a small figure of coloured dough on a skewer that stands or leans; `tip` is its top. */
function addFigure(prop: PropBuilder, foot: Point, tip: Point, kind: Kind, index: number): void {
  prop.shape(tube(foot, tip, 0.006, 4), SKEWER);
  const [x, y, z] = tip;
  const [body, second, third] = [dye(index), dye(index + 1), dye(index + 3)];
  const put = (size: readonly [number, number, number], color: string, at: Point): void => {
    prop.shape(roll(...size), color, { x: x + at[0], y: y + at[1], z: z + at[2] });
  };
  if (kind === 'flower') {
    for (let petal = 0; petal < 6; petal += 1) {
      const angle = (petal / 6) * Math.PI * 2;
      put([0.026, 0.026, 0.014], body, [Math.cos(angle) * 0.04, Math.sin(angle) * 0.04, 0]);
    }
    put([0.024, 0.024, 0.022], second, [0, 0, -0.008]);
    return;
  }
  if (kind === 'cock') {
    put([0.05, 0.04, 0.03], body, [0, 0, 0]);
    put([0.024, 0.034, 0.02], second, [0.042, 0.042, 0]);
    put([0.014, 0.016, 0.008], '#E8412F', [0.044, 0.082, 0]);
    for (const [dx, dy, color] of [
      [-0.05, 0.03, third],
      [-0.06, 0.055, second],
      [-0.045, 0.074, body],
    ] as const)
      put([0.03, 0.013, 0.012], color, [dx, dy, 0]);
    prop.shape(new ConeGeometry(0.008, 0.026, 4).rotateZ(-Math.PI / 2), '#F7C12E', {
      ...{ x: x + 0.074, y: y + 0.044, z },
    });
    return;
  }
  if (kind === 'rabbit') {
    put([0.04, 0.046, 0.034], '#F7F1E3', [0, 0, 0]);
    put([0.03, 0.028, 0.028], '#F7F1E3', [0, 0.06, -0.006]);
    for (const side of [-1, 1]) put([0.009, 0.032, 0.008], '#F06FA0', [side * 0.014, 0.105, 0]);
    put([0.014, 0.014, 0.01], body, [0, 0.012, -0.034]);
    return;
  }
  // A carp, with fins and a tail in two lobes.
  put([0.062, 0.036, 0.026], body, [0, 0.01, 0]);
  put([0.026, 0.024, 0.02], second, [0.046, 0.012, 0]);
  put([0.03, 0.018, 0.007], third, [-0.004, 0.05, 0]);
  for (const side of [-1, 1]) {
    put([0.03, 0.013, 0.008], second, [-0.074, 0.012 + side * 0.018, 0]);
    put([0.008, 0.008, 0.006], '#2B1E16', [0.05, 0.02, side * 0.018]);
  }
}

/** Chong chóng: four folded sails of two colours on a pin, looking along -Z. */
function addPinwheel(prop: PropBuilder, [x, y, z]: Point, radius: number, index: number): void {
  const [front, back] = [new Facets(), new Facets()];
  const turn = index * 0.37;
  for (let sail = 0; sail < 4; sail += 1) {
    const spot = (angle: number, out: number, deep: number): Point => [
      Math.cos(turn + (sail * Math.PI) / 2 + angle) * out * radius,
      Math.sin(turn + (sail * Math.PI) / 2 + angle) * out * radius,
      deep,
    ];
    const [corner, middle, fold] = [
      spot(0, 1, 0),
      spot(0.75, 0.62, 0.012),
      spot(0.3, 0.55, -0.035),
    ];
    for (const behind of [-3, 3]) {
      back.triangle([0, 0, 0], corner, middle, [0, 0, behind]);
      front.triangle([0, 0, -0.012], corner, fold, [0, 0, behind]);
    }
  }
  prop.shape(back.build(), dye(index), { x, y, z });
  prop.shape(front.build(), dye(index + 1), { x, y, z });
  prop.shape(new SphereGeometry(0.014, 6, 5), '#F7C12E', { x, y, z: z - 0.022 });
}

/** A mask of pasted paper: a round face with red cheeks, or a tiger with ears; it looks along -Z. */
function addMask(
  prop: PropBuilder,
  { x, y, z }: { x: number; y: number; z: number },
  tiger: boolean,
) {
  const at = (dx: number, dy: number, dz: number) => ({ x: x + dx, y: y + dy, z: z + dz });
  const face = new SphereGeometry(0.13, 14, 8, 0, Math.PI, 0, Math.PI)
    .rotateY(Math.PI)
    .scale(1, 1.1, 0.5);
  prop.shape(face, tiger ? '#F2A32E' : '#F7B9A6', { x, y, z });
  prop.shape(
    new CylinderGeometry(0.13, 0.13, 0.004, 14).rotateX(Math.PI / 2).scale(1, 1.1, 1),
    '#CBB58C',
    { x, y, z },
  );
  for (const side of [-1, 1]) {
    prop.shape(lump(0.022, 0.026, 0.01), '#2B1E16', at(side * 0.048, 0.03, -0.055));
    prop.shape(
      lump(0.028, 0.024, 0.01),
      tiger ? '#F7F1E3' : '#E0533F',
      at(side * 0.068, -0.036, -0.048),
    );
    if (tiger) prop.shape(lump(0.034, 0.038, 0.012), '#F2A32E', at(side * 0.094, 0.13, -0.004));
    for (const up of tiger ? [0.075, 0.1] : [0.078])
      prop.box('#2B1E16', 0.05, 0.012, 0.01, at(side * 0.05, up, -0.046));
  }
  prop.shape(lump(0.018, 0.014, 0.014), tiger ? '#2B1E16' : '#F09A86', at(0, -0.012, -0.066));
  const smile = new TorusGeometry(0.038, 0.009, 4, 8, Math.PI).rotateZ(Math.PI);
  prop.shape(smile, '#C5362B', at(0, -0.05, -0.06));
  prop.shape(tube([x, y + 0.13, z], [x, y + 0.36, z], 0.004, 3), PALETTE.woodDark);
}

/** On the table of the toy stall: a bundle of straw full of figures, a board of dough, pinwheels. */
export function layToys(prop: PropBuilder): void {
  const top = FAIR_TABLE_TOP;
  // Rơm: a bundle of straw, tied twice, that holds whatever is stuck into it.
  const [bx, bz] = [-0.52, 0.02];
  prop.cylinder(PALETTE.straw, 0.1, 0.46, { x: bx, y: top, z: bz, topRadius: 0.085, sides: 10 });
  for (const y of [0.1, 0.34])
    prop.cylinder(PALETTE.strawShade, 0.106, 0.03, { x: bx, y: top + y, z: bz, sides: 10 });
  for (let index = 0; index < 13; index += 1) {
    const angle = index * 2.4;
    const up = top + 0.16 + (index / 13) * 0.3;
    const lift = 0.1 + (index / 13) * 0.12;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle) * 0.9];
    addFigure(
      prop,
      [bx + dx * 0.07, up, bz + dz * 0.07],
      [bx + dx * 0.22, up + lift, bz + dz * 0.22],
      KINDS[index % KINDS.length] ?? 'cock',
      index,
    );
  }
  // The board on which they are made: balls of dough, a comb and two that are done.
  prop.box(PALETTE.wood, 0.44, 0.025, 0.3, { x: -0.06, y: top, z: -0.17 }, 'wood');
  for (let ball = 0; ball < 7; ball += 1)
    prop.shape(roll(0.034, 0.026, 0.034), dye(ball), {
      ...{ x: -0.22 + (ball % 4) * 0.088, y: top + 0.045, z: -0.24 + Math.floor(ball / 4) * 0.09 },
    });
  // Pinwheels in a rack, one above the other, so that they turn towards whoever comes.
  const [left, right] = [0.36, 0.84];
  for (const x of [left - 0.05, right + 0.03])
    prop.shape(tube([x, top, 0.12], [x, top + 0.94, 0.12], 0.014, 5), PALETTE.bambooOld);
  for (const y of [0.28, 0.6, 0.92])
    prop.shape(
      tube([left - 0.07, top + y, 0.12], [right + 0.05, top + y, 0.12], 0.012, 4),
      PALETTE.bamboo,
    );
  for (let index = 0; index < 9; index += 1) {
    const x = left + ((index % 3) + (Math.floor(index / 3) % 2) * 0.16) * 0.2;
    const y = top + 0.28 + Math.floor(index / 3) * 0.32;
    addPinwheel(prop, [x, y, 0.06], 0.125, index);
  }
  for (const [index, x] of [-0.74, -0.36, 0.02].entries())
    addMask(prop, { x, y: 1.98 - (index % 2) * 0.06, z: -0.72 }, index % 2 === 0);
}
