import { Float32BufferAttribute, TorusGeometry, type BufferGeometry } from 'three';
import { PAIR_COUNT } from '../../../../shared/sandalHeist';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { turned } from '../../world/kit/shapes';

export const HEIST_BASKET = { radius: 0.6, height: 0.34 } as const;

/** How a pair lies in the basket, seen from the middle of its bottom. */
export interface BasketSlot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
}

/** From the bottom up: how many lie side by side, how far from the middle, and how high. */
const LAYERS = [
  { count: 5, out: 0.27, up: 0.09, steep: 0.12 },
  { count: 4, out: 0.24, up: 0.2, steep: 0.34 },
  { count: 3, out: 0.15, up: 0.32, steep: 0.42 },
] as const;

/** Where the pairs lie, by their number in the game: five on the bottom, and the others on them. */
export const BASKET_SLOTS: readonly BasketSlot[] = (() => {
  const random = createRandom(53);
  const slots = LAYERS.flatMap(({ count, out, up, steep }, layer) =>
    Array.from({ length: count }, (_, index): BasketSlot => {
      const angle = ((index + layer * 0.4) / count) * Math.PI * 2;
      return {
        x: Math.cos(angle) * out,
        y: up + random() * 0.02,
        z: Math.sin(angle) * out,
        yaw: random() * Math.PI * 2,
        pitch: (random() - 0.5) * 2 * steep,
        roll: (random() - 0.5) * 2 * steep,
      };
    }),
  );
  return slots.slice(0, PAIR_COUNT);
})();

/** So many strips stand upright all round, and so many go round between them, in and out. */
const STAKES = 30;
const ROUNDS = 7;
const BAMBOO = { light: 1.06, dark: 0.7 } as const;

/** Its wall and its bottom, each strip in front of one stake and behind the next. */
function woven(radius: number, height: number): BufferGeometry {
  const wall = (out: number, from: number, to: number): [number, number][] =>
    Array.from({ length: ROUNDS + 1 }, (_, round) => {
      const up = round / ROUNDS;
      // Round at the bottom, and wider towards the rim.
      const wide = 0.62 + 0.38 * Math.sin((up * Math.PI) / 2) ** 0.8;
      return [radius * wide * out, height * (from + (to - from) * up)];
    });
  const outer = wall(1, 0, 1);
  const inner = wall(0.95, 0.05, 1).reverse();
  const rows = [[0, 0] as [number, number], ...outer, ...inner, [0, height * 0.05]] as const;
  const shape = turned(rows, STAKES).toNonIndexed();
  shape.computeVertexNormals();
  const spots = shape.getAttribute('position');
  const tones = new Float32Array(spots.count * 3);
  for (let corner = 0; corner < spots.count; corner += 3) {
    // Two triangles make one crossing: both are of the row and of the stake that they came from.
    const crossing = Math.floor(corner / 6);
    const row = crossing % (rows.length - 1);
    const stake = Math.floor(crossing / (rows.length - 1));
    const bottom = row === 0 || row === rows.length - 2;
    const over = (row + stake) % 2 === 0;
    tones.fill(
      bottom ? 0.8 : over ? BAMBOO.light : BAMBOO.dark,
      ...([corner * 3, corner * 3 + 9] as const),
    );
  }
  shape.setAttribute('color', new Float32BufferAttribute(tones, 3));
  return shape;
}

/** The whole thúng, with a double rim, a hoop round its belly, and two ears to carry it by. */
export function createHeistBasket(): BufferGeometry {
  const { radius, height } = HEIST_BASKET;
  const hoop = (wide: number, up: number, thick: number): BufferGeometry =>
    new TorusGeometry(wide, thick, 5, STAKES).rotateX(Math.PI / 2).translate(0, up, 0);
  const ear = (side: -1 | 1): BufferGeometry =>
    new TorusGeometry(0.1, 0.017, 5, 9, Math.PI)
      .rotateY(Math.PI / 2)
      .rotateZ(side * -0.5)
      .translate(side * radius, height - 0.01, 0);
  return mergeColoredParts([
    { geometry: woven(radius, height), color: PALETTE.straw },
    { geometry: hoop(radius * 0.985, height, 0.026), color: PALETTE.strawShade },
    { geometry: hoop(radius * 0.99, height - 0.045, 0.014), color: '#8F6B2C' },
    { geometry: hoop(radius * 0.9, height * 0.36, 0.012), color: '#8F6B2C' },
    { geometry: ear(-1), color: '#8F6B2C' },
    { geometry: ear(1), color: '#8F6B2C' },
  ]);
}
