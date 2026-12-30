import { BoxGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addCulm, addTie, addValance } from './bambooWork';
import { laySweets } from './fairSweets';
import { FAIR_TABLE, FAIR_TABLE_TOP } from './fairTable';
import { layToys } from './fairToys';
import { addLettering } from './lettering';
import { addOilLamp } from './oilLamp';

/** What a stall of the fair sells: figures of dough and pinwheels, or cakes and crackers. */
export type FairGoods = 'toys' | 'sweets';

export const FAIR_STALL_WIDTH = 2.1;
/** From the middle of a stall to its seller, towards its back, and to whoever stands before it. */
export const FAIR_STALL = { seller: 0.58, front: -0.82 } as const;

const HALF = FAIR_STALL_WIDTH / 2;
/** The cloth over it, from its front edge up to the back: the seller gets in from the side. */
const AWNING = { front: -0.96, back: 1.13, low: 2.45, high: 2.78 } as const;
const STRIPES = 7;
const HANGS = 1.7;
const LOOKS: Readonly<
  Record<
    FairGoods,
    {
      readonly sign: string;
      readonly cloth: readonly [string, string];
      readonly table: string;
      readonly lay: (prop: PropBuilder) => void;
    }
  >
> = {
  toys: {
    ...{ sign: 'TÒ HE', cloth: ['#D9383A', '#F6E7C4'], table: '#2F8F86' },
    lay: layToys,
  },
  sweets: {
    ...{ sign: 'BÁNH KẸO', cloth: ['#2E7FB8', '#F6E7C4'], table: '#D9548A' },
    lay: laySweets,
  },
};

/**
 * A stall that is put up for one night: a table with a cloth over it, an awning on four culms, and a
 * paraffin lamp among what it sells. It faces -Z.
 */
export function addFairStall(
  world: WorldBuilder,
  { goods, ...origin }: Offset & { readonly goods: FairGoods },
): void {
  const { sign, cloth, table, lay } = LOOKS[goods];
  world.place(origin, (prop) => {
    addAwning(prop, cloth);
    addTable(prop, table);
    lay(prop);
    addSign(prop, sign);
    addOilLamp(prop, { x: goods === 'toys' ? 0.16 : -0.02, y: FAIR_TABLE_TOP, z: -0.02 });
  });
}

function addAwning(prop: PropBuilder, cloth: readonly [string, string]): void {
  const { front, back, low, high } = AWNING;
  const depth = back - front;
  const slope = Math.atan((high - low) / depth);
  prop.solidBox(FAIR_STALL_WIDTH, high - low + 0.12, depth, { y: low, z: (front + back) / 2 });
  const wide = (FAIR_STALL_WIDTH + 0.12) / STRIPES;
  for (let stripe = 0; stripe < STRIPES; stripe += 1) {
    const strip = new BoxGeometry(wide, 0.022, depth / Math.cos(slope) + 0.1).rotateX(-slope);
    prop.shape(strip, cloth[(stripe % 2) as 0 | 1], {
      x: -HALF - 0.06 + (stripe + 0.5) * wide,
      y: (low + high) / 2 + 0.05,
      z: (front + back) / 2,
    });
  }
  addValance(prop, {
    ...{
      width: FAIR_STALL_WIDTH + 0.12,
      height: 0.2,
      tongues: STRIPES,
      colors: [cloth[1], cloth[0]],
    },
    ...{ y: low + 0.045, z: front - 0.05 },
  });
  // What hangs at the front is over everybody's head, but not over that of somebody who jumps.
  prop.solidBox(FAIR_STALL_WIDTH - 0.2, low - HANGS, 0.3, { y: HANGS, z: front + 0.2 });
  for (const side of [-1, 1]) {
    const x = side * (HALF - 0.05);
    for (const [z, top] of [
      [front + 0.08, low],
      [back - 0.08, high],
    ] as const) {
      addCulm(prop, [x, 0, z], [x, top + 0.02, z], 0.036);
      addTie(prop, [x, top - 0.05, z], 0.05, 'y');
      prop.solidCylinder(0.06, low, { x, z });
    }
    addCulm(prop, [x, low - 0.02, front + 0.02], [x, high - 0.02, back], 0.026, undefined, 5);
  }
  for (const [y, z] of [
    [low - 0.02, front + 0.08],
    [high - 0.04, back - 0.08],
  ] as const)
    addCulm(prop, [-HALF, y, z], [HALF, y, z], 0.026, undefined, 5);
}

/** Boards on trestles under a cloth that hangs down at the front; nobody gets up on the goods. */
function addTable(prop: PropBuilder, color: string): void {
  const { width, depth, height, z } = FAIR_TABLE;
  prop.solidBox(width, height, depth, { z });
  prop.barrierBox(width, 1.7, depth, { y: height, z });
  prop.box(PALETTE.wood, width, 0.04, depth, { y: height - 0.045, z }, 'wood');
  prop.box(color, width + 0.03, 0.012, depth + 0.03, { y: height - 0.007, z });
  prop.box(color, width + 0.03, 0.3, 0.012, { y: height - 0.305, z: z - depth / 2 - 0.012 });
  prop.box('#F2D26A', width + 0.034, 0.035, 0.016, { y: height - 0.3, z: z - depth / 2 - 0.012 });
  for (const side of [-1, 1]) {
    prop.box(color, 0.012, 0.3, depth + 0.03, {
      x: side * (width / 2 + 0.012),
      y: height - 0.305,
      z,
    });
    for (const end of [-1, 1])
      addCulm(
        prop,
        [side * (width / 2 - 0.1), 0, z + end * (depth / 2 - 0.02)],
        [side * (width / 2 - 0.16), height - 0.04, z + end * (depth / 2 - 0.12)],
        0.026,
        undefined,
        5,
      );
  }
}

/** A board on the edge of the awning. */
function addSign(prop: PropBuilder, text: string): void {
  const [wide, tall] = [text.length * 0.185 + 0.26, 0.32];
  const at = { y: AWNING.low + 0.1, z: AWNING.front - 0.08 };
  prop.box('#7A2E22', wide, tall, 0.035, at);
  for (const y of [at.y - 0.015, at.y + tall - 0.015])
    prop.box('#FFD04A', wide + 0.05, 0.03, 0.05, { ...at, y });
  addLettering(prop, text, {
    ...{ x: 0, y: at.y + 0.055, z: at.z - 0.018, height: 0.165, color: '#FFE7A8', depth: 0.02 },
  });
}
