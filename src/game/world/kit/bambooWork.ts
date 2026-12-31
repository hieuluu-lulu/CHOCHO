import { Color, Float32BufferAttribute, TorusGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { CELLS } from '../foliage/atlas';
import { PropBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { wrap } from './loft';
import { tube, type Point } from './shapes';

/** What is put together from bamboo by hand: culms, the ties between them, mats and strips of cloth. */

/** The picture of a culm is laid along so many meters of it. */
const PICTURE = 2.4;
/** A mat is woven of strips so wide. */
const STRIP = 0.105;
/** Bamboo that was cut a while ago and has dried in the sun. */
const DRY = '#D6BA70';

/** A culm from one point to another, with its joints; it gets a little thinner towards `to`. */
export function addCulm(
  prop: PropBuilder,
  from: Point,
  to: Point,
  radius: number,
  color: string = DRY,
  sides = 6,
): void {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const culm = tube(from, to, radius, sides, radius * 0.88);
  prop.sheet(wrap(culm, CELLS.cane, Math.max(long / PICTURE, 0.3)), color);
}

/** Where two culms cross they are tied together. `along` is the axis of the one it goes round. */
export function addTie(
  prop: PropBuilder,
  [x, y, z]: Point,
  radius: number,
  along: 'x' | 'y' | 'z',
): void {
  const ring = new TorusGeometry(radius, radius * 0.24, 4, 7);
  if (along === 'x') ring.rotateY(Math.PI / 2);
  if (along === 'y') ring.rotateX(Math.PI / 2);
  prop.shape(ring.translate(x, y, z), PALETTE.strawShade);
}

/**
 * Phên: a mat of split bamboo that stands on the origin in the XY plane, woven two over and two
 * under, and seen from both sides.
 */
export function woven(width: number, height: number): BufferGeometry {
  const [columns, rows] = [width, height].map((size) => Math.max(Math.round(size / STRIP), 1)) as [
    number,
    number,
  ];
  const mat = new Facets();
  const tones: number[] = [];
  const spot = (column: number, row: number): Point => [
    (column / columns - 0.5) * width,
    (row / rows) * height,
    0,
  ];
  for (let column = 0; column < columns; column += 1)
    for (let row = 0; row < rows; row += 1)
      for (const behind of [-1, 1]) {
        const corners = [spot(column, row), spot(column + 1, row)] as const;
        const above = [spot(column + 1, row + 1), spot(column, row + 1)] as const;
        mat.quad(...corners, ...above, [0, height / 2, behind]);
        const over = (column + row) % 4 < 2;
        const tone = (over ? 1.04 : 0.8) + ((column * 7 + row * 3) % 5) * 0.02;
        for (let corner = 0; corner < 6; corner += 1) tones.push(tone, tone, tone);
      }
  const geometry = mat.build();
  return geometry.setAttribute('color', new Float32BufferAttribute(tones, 3));
}

/**
 * A strip of cloth along the edge of a roof, cut into tongues in turn of one colour and the other.
 * It hangs from the origin in the XY plane and is seen from both sides.
 */
export function addValance(
  prop: PropBuilder,
  {
    width,
    height,
    tongues,
    colors,
    ...at
  }: {
    readonly width: number;
    readonly height: number;
    readonly tongues: number;
    readonly colors: readonly [string, string];
    readonly x?: number;
    readonly y?: number;
    readonly z?: number;
    readonly yaw?: number;
  },
): void {
  const cloth = [new Facets(), new Facets()] as const;
  const wide = width / tongues;
  for (let tongue = 0; tongue < tongues; tongue += 1) {
    const middle = -width / 2 + (tongue + 0.5) * wide;
    const facets = cloth[(tongue % 2) as 0 | 1];
    // Each of them blows a little to the front or to the back.
    const blown = Math.sin(tongue * 2.1) * 0.03;
    const edge = (across: number, down: number): Point => [
      middle + across * wide,
      -down * height,
      down * blown,
    ];
    const rim = [
      edge(-0.5, 0),
      edge(-0.5, 0.62),
      edge(-0.27, 0.92),
      edge(0, 1),
      edge(0.27, 0.92),
      edge(0.5, 0.62),
      edge(0.5, 0),
    ];
    for (const behind of [-4, 4]) facets.fan(edge(0, 0), rim, [middle, -height / 2, behind], false);
  }
  cloth.forEach((facets, index) => {
    if (!facets.isEmpty) prop.shape(facets.build(), colors[index as 0 | 1], at);
  });
}

/** How something that was put up by hand has turned out: out of plumb, and more or less bleached. */
export interface Handiwork {
  /** So far it leans to the side and to the front, in meters for each meter of its height. */
  readonly lean: readonly [x: number, z: number];
  /** 1 as it is, less for older and darker, more for fresh straw. */
  readonly tone?: number;
}

/** Builds something that then leans as a whole from the ground up. Its solids stay where they are. */
export function byHand(
  prop: PropBuilder,
  { lean: [leanX, leanZ], tone = 1 }: Handiwork,
  build: (own: PropBuilder) => void,
): void {
  const own = new PropBuilder();
  build(own);
  const tint = new Color();
  for (const part of own.settle()) {
    const spots = part.geometry.getAttribute('position');
    for (let corner = 0; corner < spots.count; corner += 1) {
      const up = Math.max(spots.getY(corner), 0);
      spots.setX(corner, spots.getX(corner) + up * leanX);
      spots.setZ(corner, spots.getZ(corner) + up * leanZ);
    }
    const color = `#${tint.set(part.color).multiplyScalar(tone).getHexString()}`;
    prop.parts.push({ ...part, color });
  }
  prop.solids.push(...own.solids);
  prop.lights.push(...own.lights);
}
