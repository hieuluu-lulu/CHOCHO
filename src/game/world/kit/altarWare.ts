import {
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { addLotusBud, addLotusFlower, addStalk, LOTUS_PINK, petal, type Bloom } from './petals';
import { tube, turned } from './shapes';

/** What stands on an altar: lamps, candles, incense, flowers and fruit. */

const BRASS = '#D9A53A';
const BRONZE = '#8C6B3A';
const PORCELAIN = '#F6FAFC';
const COBALT = '#2F62B0';

interface At {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A light of its own: so much brighter than what the day leaves in here. */
export function glowing(geometry: BufferGeometry, strength: number): BufferGeometry {
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute(
    'color',
    new Float32BufferAttribute(new Float32Array(count * 3).fill(strength), 3),
  );
  return geometry;
}

function flame(prop: PropBuilder, { x, y, z }: At, size: number): void {
  const drop = (reach: number): BufferGeometry =>
    turned(
      [
        [0, 0],
        [0.32 * reach, 0.28 * reach],
        [0.24 * reach, 0.6 * reach],
        [0, 1.3 * reach],
      ],
      7,
    );
  prop.shape(glowing(drop(size), 1.9), '#FFB23A', { x, y, z });
  prop.shape(glowing(drop(size * 0.55).translate(0, 0, -0.012), 2.4), '#FFF3C4', { x, y, z });
}

/** Chân nến: a stand of turned brass with a red candle, `height` up to the wick. */
export function addCandlestick(prop: PropBuilder, at: At, height: number): void {
  const stand = height * 0.55;
  prop.shape(
    turned(
      [
        [0.105, 0],
        [0.105, 0.018],
        [0.06, 0.04],
        [0.028, stand * 0.22],
        [0.05, stand * 0.34],
        [0.05, stand * 0.4],
        [0.02, stand * 0.52],
        [0.02, stand * 0.72],
        [0.045, stand * 0.82],
        [0.03, stand * 0.92],
        [0.085, stand],
        [0, stand],
      ],
      14,
    ),
    BRASS,
    at,
  );
  prop.shape(new CylinderGeometry(0.036, 0.04, height - stand, 10), '#CE2E26', {
    ...at,
    y: at.y + (height + stand) / 2,
  });
  // A band of gold paper, as on the candles of the pagoda.
  prop.shape(new CylinderGeometry(0.0405, 0.0405, 0.05, 10, 1, true), '#F0C24A', {
    ...at,
    y: at.y + stand + (height - stand) * 0.45,
  });
  flame(prop, { ...at, y: at.y + height + 0.005 }, 0.07);
}

/** Đèn hoa sen: a stem of brass with three lotus on it, a light in every one. */
export function addLotusLamp(prop: PropBuilder, at: At, height: number): void {
  prop.shape(
    turned(
      [
        [0.14, 0],
        [0.14, 0.02],
        [0.07, 0.05],
        [0.03, 0.1],
        [0.024, height * 0.5],
        [0.05, height * 0.55],
        [0.02, height * 0.62],
        [0.018, height - 0.02],
        [0, height - 0.02],
      ],
      12,
    ),
    BRASS,
    at,
  );
  const light: Bloom = { foot: '#FFE9A0', tip: '#F58FA6' };
  const lotus = (x: number, y: number, z: number, size: number): void => {
    for (let index = 0; index < 7; index += 1)
      prop.shape(
        petal({
          length: 0.62 * size,
          width: 0.42 * size,
          lean: [0.75, 0.05],
          cup: 0.5,
          fine: false,
          ...light,
        })
          .translate(0, 0, -0.06 * size)
          .rotateY((index / 7) * Math.PI * 2),
        '#FFFFFF',
        { x, y, z },
      );
    flame(prop, { x, y: y + 0.08 * size, z }, 0.42 * size);
  };
  lotus(at.x, at.y + height - 0.02, at.z, 0.24);
  for (const side of [-1, 1]) {
    const [x, y, z] = [at.x + side * 0.2, at.y + height * 0.72, at.z - 0.04];
    prop.shape(tube([at.x, at.y + height * 0.56, at.z], [x, y - 0.06, z], 0.012, 5), BRASS);
    prop.shape(tube([x, y - 0.06, z], [x, y, z], 0.012, 5), BRASS);
    lotus(x, y, z, 0.18);
  }
}

/** Bát hương: a bowl of blue and white porcelain full of sand, with incense that glows. */
export function addIncenseBowl(prop: PropBuilder, { x, y, z }: At, size: number): void {
  const ring = (height: number, reach: number, thick: number): void => {
    prop.shape(new TorusGeometry(reach * size, thick * size, 4, 22).rotateX(Math.PI / 2), COBALT, {
      x,
      y: y + height * size,
      z,
    });
  };
  prop.shape(new CylinderGeometry(0.15 * size, 0.17 * size, 0.05 * size, 16), '#6B2A1C', {
    x,
    y: y + 0.025 * size,
    z,
  });
  prop.shape(
    turned(
      [
        [0.09, 0.05],
        [0.09, 0.08],
        [0.17, 0.15],
        [0.195, 0.24],
        [0.175, 0.31],
        [0.19, 0.34],
        [0.165, 0.34],
        [0.16, 0.315],
        [0, 0.315],
      ],
      22,
    ).scale(size, size, size),
    PORCELAIN,
    { x, y, z },
  );
  ring(0.33, 0.186, 0.007);
  ring(0.11, 0.122, 0.006);
  // Clouds and a pearl in blue, painted round its belly.
  for (let index = 0; index < 9; index += 1) {
    const angle = (index / 9) * Math.PI * 2;
    const cloud = new TorusGeometry(0.034, 0.0075, 4, 10, Math.PI * 1.5)
      .rotateZ(index % 2 === 0 ? 0 : Math.PI)
      .translate(0, 0.215, -0.194)
      .rotateY(angle)
      .scale(size, size, size);
    prop.shape(cloud, COBALT, { x, y, z });
  }
  prop.shape(new CylinderGeometry(0.158 * size, 0.158 * size, 0.01, 16), '#CDBB98', {
    x,
    y: y + 0.318 * size,
    z,
  });
  for (const [dx, dz, lean] of [
    [0, 0, 0],
    [0.045, 0.02, 0.05],
    [-0.045, 0.015, -0.05],
    [0.08, -0.03, 0.09],
    [-0.075, -0.035, -0.1],
  ] as const) {
    const top = {
      x: x + (dx + lean) * size,
      y: y + (0.74 - Math.abs(dx)) * size,
      z: z + dz * size,
    };
    const foot = [x + dx * size, y + 0.3 * size, z + dz * size] as const;
    prop.shape(tube(foot, [top.x, top.y, top.z], 0.0055, 4), '#A8452E');
    prop.shape(glowing(new IcosahedronGeometry(0.011, 0), 2.2), '#FF7A2E', top);
  }
}

/** Bình hoa: a tall vase of blue and white porcelain, with lotus or chrysanthemums in it. */
export function addAltarVase(
  prop: PropBuilder,
  at: At,
  size: number,
  flowers: 'lotus' | 'chrysanthemum',
): void {
  prop.shape(
    turned(
      [
        [0.075, 0],
        [0.08, 0.02],
        [0.07, 0.05],
        [0.135, 0.2],
        [0.13, 0.3],
        [0.06, 0.4],
        [0.052, 0.46],
        [0.09, 0.53],
        [0.075, 0.525],
        [0, 0.45],
      ],
      18,
    ).scale(size, size, size),
    PORCELAIN,
    at,
  );
  for (const [height, reach] of [
    [0.035, 0.077],
    [0.36, 0.09],
    [0.525, 0.088],
  ] as const)
    prop.shape(new TorusGeometry(reach * size, 0.007 * size, 4, 18).rotateX(Math.PI / 2), COBALT, {
      ...at,
      y: at.y + height * size,
    });
  // A lotus in blue on its belly, three times round.
  for (let index = 0; index < 3; index += 1)
    for (const lean of [-0.95, 0, 0.95])
      prop.shape(
        petal({
          length: 0.085,
          width: 0.05,
          lean: [0, 0],
          cup: 0.1,
          foot: COBALT,
          tip: '#7FA9E0',
          fine: false,
          closed: true,
        })
          .rotateZ(lean)
          .translate(0, 0.195, -0.137 + Math.abs(lean) * 0.012)
          .rotateY((index / 3) * Math.PI * 2)
          .scale(size, size, size),
        '#FFFFFF',
        at,
      );
  if (flowers === 'lotus') addLotusBunch(prop, { ...at, y: at.y + 0.5 * size }, size);
  else addChrysanthemums(prop, { ...at, y: at.y + 0.5 * size }, size);
}

/** Three open lotus and three buds, on stalks that lean apart, and two round leaves. */
function addLotusBunch(prop: PropBuilder, { x, y, z }: At, size: number): void {
  for (const [angle, reach, high, open] of [
    [0, 0.02, 0.62, true],
    [-1.2, 0.2, 0.42, true],
    [1.35, 0.21, 0.4, true],
    [-0.5, 0.13, 0.78, false],
    [0.75, 0.14, 0.72, false],
    [2.6, 0.17, 0.56, false],
  ] as const) {
    // They turn towards whoever stands in front.
    const [dx, dz] = [Math.sin(angle) * reach * size, -Math.cos(angle) * reach * size];
    const top = { x: x + dx, y: y + high * size, z: z + dz };
    addStalk(prop, [x, y - 0.08, z], [top.x, top.y, top.z], 0.009 * size);
    if (open) addLotusFlower(prop, 0.27 * size, top);
    else addLotusBud(prop, 0.27 * size, top, LOTUS_PINK);
  }
  for (const [angle, high] of [
    [-2, 0.3],
    [2.1, 0.26],
  ] as const) {
    const top = { x: x + Math.sin(angle) * 0.24 * size, y: y + high * size, z: z - 0.05 * size };
    addStalk(prop, [x, y - 0.08, z], [top.x, top.y, top.z], 0.008 * size);
    const pad = new SphereGeometry(0.13 * size, 14, 4, 0, Math.PI * 2, 0, 0.9);
    prop.shape(pad.scale(1, 0.55, 1).rotateX(-0.5), '#5E9A4C', { ...top, y: top.y - 0.05 * size });
    const under = new SphereGeometry(0.128 * size, 14, 4, 0, Math.PI * 2, 0, 0.9);
    under.scale(-1, 0.55, 1).rotateX(-0.5);
    prop.shape(under, '#7DB360', { ...top, y: top.y - 0.052 * size });
  }
}

/** Hoa cúc vàng: a dome of golden heads over their leaves. */
function addChrysanthemums(prop: PropBuilder, { x, y, z }: At, size: number): void {
  const heads = 11;
  for (let index = 0; index < heads; index += 1) {
    const share = index / (heads - 1);
    const angle = index * 2.4;
    const reach = Math.sqrt(share) * 0.27 * size;
    const [dx, dz] = [Math.cos(angle) * reach, Math.sin(angle) * reach * 0.8];
    const top = { x: x + dx, y: y + (0.5 - share * 0.3) * size, z: z + dz };
    addStalk(prop, [x, y - 0.06, z], [top.x, top.y, top.z], 0.007 * size, '#4F8038');
    const tone = index % 3 === 0 ? '#FFE27A' : '#F7B92C';
    for (const [ring, count, lean] of [
      [0, 8, 1.15],
      [1, 6, 0.6],
    ] as const)
      for (let leaf = 0; leaf < count; leaf += 1)
        prop.shape(
          petal({
            length: (0.105 - ring * 0.02) * size,
            width: 0.036 * size,
            lean: [lean, lean - 0.5],
            cup: 0.4,
            foot: '#E08E1C',
            tip: tone,
            fine: false,
          })
            .rotateY(((leaf + ring * 0.5) / count) * Math.PI * 2)
            // The heads look outwards, those in the middle up.
            .rotateX(-0.35),
          '#FFFFFF',
          top,
        );
    if (index % 2 === 0) continue;
    prop.shape(
      petal({
        length: 0.2 * size,
        width: 0.09 * size,
        lean: [0.9, 1.5],
        cup: 0.3,
        foot: '#3F7334',
        tip: '#6FA64A',
        fine: false,
      }).rotateY(-angle - Math.PI / 2),
      '#FFFFFF',
      { x: x + dx * 0.4, y: y + 0.05 * size, z: z + dz * 0.4 },
    );
  }
}

/** Mâm quả: oranges, or whatever `color` says, heaped on a footed dish of red lacquer. */
export function addFruitDish(prop: PropBuilder, at: At, size: number, color: string): void {
  prop.shape(
    turned(
      [
        [0.12, 0],
        [0.12, 0.02],
        [0.05, 0.06],
        [0.04, 0.12],
        [0.09, 0.15],
        [0.24, 0.19],
        [0.25, 0.215],
        [0, 0.2],
      ],
      18,
    ).scale(size, size, size),
    '#A8301F',
    at,
  );
  prop.shape(new TorusGeometry(0.247 * size, 0.009 * size, 4, 20).rotateX(Math.PI / 2), '#EDB93F', {
    ...at,
    y: at.y + 0.212 * size,
  });
  // A pyramid: seven, then three, then one.
  const ball = 0.084 * size;
  for (const [count, reach, high] of [
    [6, 0.15, 0.27],
    [1, 0, 0.27],
    [3, 0.088, 0.395],
    [1, 0, 0.52],
  ] as const)
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + high * 3;
      const [x, z] = [at.x + Math.cos(angle) * reach * size, at.z + Math.sin(angle) * reach * size];
      const y = at.y + high * size;
      prop.shape(new SphereGeometry(ball, 10, 7), color, { x, y, z });
      prop.shape(new IcosahedronGeometry(ball * 0.18, 0), '#5E7F34', { x, y: y + ball * 0.96, z });
    }
}

/** Chuông gia trì: a great bowl of bronze on a cushion; it hums when it is struck on the rim. */
export function addSingingBowl(prop: PropBuilder, at: At, untouched: number): void {
  // Nobody climbs onto it: it blocks as high as whoever puts it there says.
  prop.solidCylinder(0.42, untouched, at);
  prop.shape(new CylinderGeometry(0.3, 0.36, 0.4, 14), '#6B1F16', { ...at, y: at.y + 0.2 });
  prop.shape(
    turned(
      [
        [0.3, 0.4],
        [0.4, 0.45],
        [0.38, 0.53],
        [0.2, 0.55],
        [0, 0.54],
      ],
      18,
    ),
    '#C93A2C',
    at,
  );
  prop.shape(
    turned(
      [
        [0.12, 0.53],
        [0.3, 0.6],
        [0.37, 0.74],
        [0.37, 0.92],
        [0.395, 0.95],
        [0.36, 0.95],
        [0.34, 0.76],
        [0.24, 0.63],
        [0, 0.6],
      ],
      24,
    ),
    BRONZE,
    at,
  );
  for (const high of [0.8, 0.85])
    prop.shape(new TorusGeometry(0.372, 0.007, 4, 24).rotateX(Math.PI / 2), '#C79B52', {
      ...at,
      y: at.y + high,
    });
  // What it is struck with lies across it.
  const [y, z] = [at.y + 0.97, at.z];
  prop.shape(tube([at.x - 0.42, y, z - 0.1], [at.x + 0.3, y, z + 0.05], 0.022, 6), PALETTE.wood);
  prop.shape(new CylinderGeometry(0.045, 0.045, 0.2, 9).rotateZ(Math.PI / 2 - 0.2), '#B5332A', {
    x: at.x + 0.24,
    y,
    z: z + 0.04,
  });
}
