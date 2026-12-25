import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PropBuilder } from '../WorldBuilder';
import { tube, turned } from './shapes';

interface PetalShape {
  readonly length: number;
  readonly width: number;
  /** How far it leans out from upright at its foot and at its tip, in radians. */
  readonly lean: readonly [foot: number, tip: number];
  /** How deep it is hollowed, against its width. */
  readonly cup: number;
  readonly foot: string;
  readonly tip: string;
  /** A small one, or one far away, needs no more than a few faces. */
  readonly fine?: boolean;
  /** Only its outside is ever seen, like that of a relief. */
  readonly closed?: boolean;
}

/**
 * A petal of a lotus: broad below, pointed above, hollow like a spoon and bent outwards. It stands
 * on the origin and leans out towards -Z; both of its sides are seen.
 */
export function petal({
  length,
  width,
  lean: [low, high],
  cup,
  foot,
  tip,
  fine = true,
  closed = false,
}: PetalShape): BufferGeometry {
  const [from, to] = [new Color(foot), new Color(tip)];
  const color = new Color();
  const [rows, columns] = fine ? [ROWS, 4] : [[0, 0.4, 0.75, 1], 2];
  const [positions, colors]: [number[], number[]] = [[], []];
  let [up, out, before] = [0, 0, 0];
  for (const share of rows) {
    const angle = low + (high - low) * share;
    up += Math.cos(angle) * length * (share - before);
    out += Math.sin(angle) * length * (share - before);
    before = share;
    const wide = (width / 2) * breadth(share);
    for (let column = 0; column <= columns; column += 1) {
      const side = (column / columns) * 2 - 1;
      // The rims stand in front of the middle, towards the heart of the flower.
      const back = cup * wide * (1 - side * side);
      positions.push(side * wide, up - Math.sin(angle) * back, -(out + Math.cos(angle) * back));
      // Darker towards the tip, and along the vein in the middle.
      color.copy(from).lerp(to, Math.min(share ** 1.7 + (side === 0 ? 0.08 : 0), 1));
      colors.push(...color.toArray());
    }
  }
  const [front, rear]: [number[], number[]] = [[], []];
  const across = columns + 1;
  for (let row = 0; row < rows.length - 1; row += 1)
    for (let column = 0; column < columns; column += 1) {
      const corner = row * across + column;
      front.push(corner, corner + across, corner + 1);
      front.push(corner + 1, corner + across, corner + across + 1);
      rear.push(corner, corner + 1, corner + across);
      rear.push(corner + 1, corner + across + 1, corner + across);
    }
  const side = (index: number[]): BufferGeometry => {
    const geometry = new BufferGeometry();
    const corners = positions.length / 3;
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array(corners * 2), 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };
  return closed ? side(front) : mergeGeometries([side(front), side(rear)]);
}

const ROWS = [0, 0.22, 0.45, 0.68, 0.86, 1] as const;

/** How broad a petal is on its way from the foot to the tip: round, with a small point. */
function breadth(share: number): number {
  if (share < 0.5) return 0.66 + 0.34 * Math.sin(share * Math.PI);
  return Math.max(1 - ((share - 0.5) / 0.5) ** 2.6, 0) ** 0.62;
}

interface At {
  readonly x?: number;
  readonly y: number;
  readonly z: number;
}

/** How high the seat of a lotus throne is, against its radius. */
export const LOTUS_SEAT = 0.5;

/** Tones of a petal: what it is at its foot and at its tip. */
export interface Bloom {
  readonly foot: string;
  readonly tip: string;
}

export const LOTUS_PINK: Bloom = { foot: '#FFF1EC', tip: '#E9718F' };
export const LOTUS_WHITE: Bloom = { foot: '#F3F6DC', tip: '#FFFDF6' };

/** An open lotus of about `size` across: three rings of petals round a yellow heart. */
export function addLotusFlower(
  prop: PropBuilder,
  size: number,
  { x = 0, y, z }: At,
  bloom: Bloom = LOTUS_PINK,
): void {
  for (const [ring, count, lean, length] of [
    [0, 7, [0.62, 1.05], 0.5],
    [1, 6, [0.32, 0.6], 0.5],
    [2, 4, [0.08, 0.16], 0.42],
  ] as const)
    for (let index = 0; index < count; index += 1) {
      const leaf = petal({
        length: length * size,
        width: 0.34 * size,
        lean: [lean[0], lean[1]],
        cup: 0.5,
        fine: false,
        ...bloom,
      })
        .translate(0, 0, -0.05 * size)
        .rotateY(((index + ring * 0.5) / count) * Math.PI * 2);
      prop.shape(leaf, '#FFFFFF', { x, y, z });
    }
  prop.shape(
    turned(
      [
        [0.03 * size, 0],
        [0.09 * size, 0.14 * size],
        [0, 0.15 * size],
      ],
      7,
    ),
    '#E8C443',
    { x, y, z },
  );
}

/** A bud, closed to a point. */
export function addLotusBud(
  prop: PropBuilder,
  size: number,
  { x = 0, y, z }: At,
  bloom: Bloom = LOTUS_PINK,
): void {
  for (let index = 0; index < 4; index += 1)
    prop.shape(
      petal({
        length: 0.46 * size,
        width: 0.34 * size,
        lean: [0.42, -0.5],
        cup: 0.75,
        ...bloom,
      }).rotateY((index / 4) * Math.PI * 2),
      '#FFFFFF',
      { x, y, z },
    );
  prop.shape(new IcosahedronGeometry(0.07 * size, 0), '#7FA35E', { x, y, z });
}

/** A stalk that bends a little on its way up. */
export function addStalk(
  prop: PropBuilder,
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  thick: number,
  color = '#5E8F3C',
): void {
  const middle = [
    from[0] + (to[0] - from[0]) * 0.3,
    from[1] + (to[1] - from[1]) * 0.55,
    from[2] + (to[2] - from[2]) * 0.3,
  ] as const;
  prop.shape(tube(from, middle, thick, 5), color);
  prop.shape(tube(middle, to, thick, 5), color);
}

interface ThroneLook {
  readonly petals: Bloom;
  readonly core: string;
  readonly band: string;
}

const GILDED: ThroneLook = {
  petals: { foot: '#FFE9DC', tip: '#E46C86' },
  core: '#C98A24',
  band: '#F6D36B',
};

/**
 * Đài sen: a throne of lotus, `radius` across the middle: two rings of petals open upwards, one is
 * turned down over a moulded foot. Its seat is `LOTUS_SEAT` of that high.
 */
export function addLotusThrone(
  prop: PropBuilder,
  radius: number,
  { x = 0, y, z }: At,
  look: ThroneLook = GILDED,
): void {
  const at = { x, y, z };
  const core = turned(
    [
      [0.8, 0],
      [0.82, 0.04],
      [0.74, 0.08],
      [0.64, 0.12],
      [0.6, 0.2],
      [0.68, 0.25],
      [0.82, 0.32],
      [0.88, 0.44],
      [0.86, LOTUS_SEAT],
      [0, LOTUS_SEAT],
    ],
    28,
  );
  prop.shape(core.scale(radius, radius, radius), look.core, at);
  for (const [height, reach, thick] of [
    [0.03, 0.82, 0.03],
    [0.205, 0.61, 0.026],
  ] as const)
    prop.shape(
      turned(
        [
          [reach, height - thick],
          [reach + thick, height],
          [reach, height + thick],
        ],
        28,
      ).scale(radius, radius, radius),
      look.band,
      at,
    );
  const count = 15;
  for (const [ring, reach, height, length, lean] of [
    // Turned down, over the foot.
    [0, 0.6, 0.2, 0.23, [1.55, 2.25]],
    [1, 0.66, 0.22, 0.46, [1.15, 0.05]],
    [0, 0.72, 0.25, 0.42, [0.85, -0.2]],
  ] as const)
    for (let index = 0; index < count; index += 1) {
      const leaf = petal({
        length,
        width: 0.37,
        lean: [lean[0], lean[1]],
        cup: 0.42,
        ...look.petals,
      });
      leaf
        .translate(0, height, -reach)
        .rotateY(((index + ring * 0.5) / count) * Math.PI * 2)
        .scale(radius, radius, radius);
      prop.shape(leaf, '#FFFFFF', at);
    }
}
