import { CylinderGeometry, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { addAltarVase, addCandlestick, addFruitDish, addIncenseBowl, glowing } from './altarWare';
import { blockUp } from './homeFurniture';
import { faceted, tube, turned } from './shapes';

/** The cabinet that the family altar stands on. */
export const HOME_ALTAR = { width: 1.24, depth: 0.5, height: 1.02 } as const;
const PETALS = 8;
const LACQUER = '#6E2A1C';
export const TEA_TABLE = { width: 0.86, depth: 0.58, top: 0.52 } as const;
const STOOL = { radius: 0.17, height: 0.3 } as const;
/** The lamp hangs so high, on a cord from the ridge. */
/** Over the floor: how high a bulb hangs, how far from the ceiling at least, and that ceiling. */
const LAMP = { height: 2.35, cord: 0.38, ceiling: 3.1 } as const;

/**
 * Bàn thờ gia tiên: the altar of the ancestors on a cabinet of dark wood, with incense, candles,
 * flowers and fruit; `addAltarPanel` goes behind it. Its front is towards -Z.
 */
export function addHomeAltar(world: WorldBuilder, origin: Offset): void {
  const { width, depth, height } = HOME_ALTAR;
  world.place(origin, (prop) => {
    blockUp(prop, width, height, depth);
    prop.box(LACQUER, width - 0.1, height - 0.06, depth - 0.08, {}, 'wood');
    prop.box(PALETTE.woodDark, width, 0.06, depth, { y: height - 0.06 }, 'wood');
    const front = -(depth - 0.08) / 2;
    for (const side of [-1, 0, 1]) {
      const at = { x: side * 0.37, y: 0.14, z: front - 0.008 };
      prop.box(PALETTE.woodDark, 0.31, 0.62, 0.018, at, 'wood');
      prop.box(PALETTE.gold, 0.12, 0.12, 0.012, { ...at, y: 0.39, z: front - 0.018 });
    }
    const y = height;
    addIncenseBowl(prop, { x: 0, y, z: -0.02 }, 0.62);
    for (const side of [-1, 1]) addCandlestick(prop, { x: side * 0.24, y, z: 0.04 }, 0.3);
    addAltarVase(prop, { x: -0.48, y, z: 0.04 }, 0.6, 'lotus');
    addFruitDish(prop, { x: 0.46, y, z: 0 }, 0.58, PALETTE.warningOrange);
  });
}

/** The red panel with a gilt lotus on the wall behind the altar, which it is given the place of. */
export function addAltarPanel(world: WorldBuilder, origin: Offset): void {
  const { depth, height } = HOME_ALTAR;
  world.place(origin, (prop) => {
    const wall = depth / 2 - 0.02;
    prop.box(PALETTE.gold, 0.78, 0.98, 0.02, { y: height + 0.22, z: wall });
    prop.box(PALETTE.paperRed, 0.7, 0.9, 0.02, { y: height + 0.26, z: wall - 0.01 });
    // A lotus in a ring, of gilt.
    const heart = { y: height + 0.76, z: wall - 0.024 };
    for (const [radius, thick] of [
      [0.25, 0.014],
      [0.21, 0.007],
    ] as const)
      prop.shape(new TorusGeometry(radius, thick, 5, 28), PALETTE.gold, heart);
    for (let petal = 0; petal < PETALS; petal += 1) {
      const leaf = new SphereGeometry(1, 8, 6).scale(0.036, 0.075, 0.012).translate(0, 0.095, 0);
      prop.shape(leaf.rotateZ((petal / PETALS) * Math.PI * 2), PALETTE.gold, heart);
    }
    prop.shape(new SphereGeometry(0.036, 10, 7).scale(1, 1, 0.5), PALETTE.gold, heart);
  });
}

/** The table by the window, where mother pours the tea, with two stools at it. */
export function addTeaTable(world: WorldBuilder, origin: Offset): void {
  const { width, depth, top } = TEA_TABLE;
  world.place(origin, (prop) => {
    prop.solidBox(width, top + 0.16, depth);
    prop.box(PALETTE.wood, width, 0.05, depth, { y: top - 0.05 }, 'wood');
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        prop.box(PALETTE.woodDark, 0.055, top - 0.05, 0.055, {
          x: end * (width / 2 - 0.06),
          z: side * (depth / 2 - 0.06),
        });
    prop.box(PALETTE.woodDark, 0.5, 0.016, 0.34, { y: top });
    const pot = turned(
      [
        [0, 0],
        [0.075, 0],
        [0.11, 0.05],
        [0.1, 0.1],
        [0.05, 0.135],
        [0, 0.145],
      ],
      9,
    );
    const at = { x: -0.1, y: top + 0.016, z: 0.02 };
    prop.shape(faceted(pot), PALETTE.wallWhite, at);
    const spout = [at.x + 0.085, at.y + 0.06, at.z] as const;
    prop.shape(tube(spout, [at.x + 0.17, at.y + 0.12, at.z], 0.016, 4), PALETTE.wallWhite);
    for (const [x, z] of [
      [0.13, -0.09],
      [0.17, 0.05],
      [0.06, 0.11],
    ] as const)
      prop.cylinder(PALETTE.accentTurquoise, 0.026, 0.045, {
        x,
        y: top + 0.016,
        z,
        topRadius: 0.035,
        sides: 7,
      });
    for (const end of [-1, 1]) {
      const x = end * (width / 2 + 0.24);
      prop.solidCylinder(STOOL.radius, STOOL.height, { x });
      prop.cylinder(PALETTE.wood, STOOL.radius, 0.045, { x, y: STOOL.height - 0.045, sides: 12 });
      for (const leg of [0, 1, 2]) {
        const angle = (leg / 3) * Math.PI * 2;
        const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
        const foot = [x + dx * 0.15, 0, dz * 0.15] as const;
        prop.shape(tube(foot, [x + dx * 0.1, 0.27, dz * 0.1], 0.02, 5), PALETTE.woodDark);
      }
    }
  });
}

/** Võng xếp: how long and wide it is, and where it hangs. */
export const HAMMOCK = { length: 2, width: 0.66, high: 0.74, low: 0.3 } as const;

/** A hammock of striped cloth between the two ends of a folding frame, along X. */
export function addHammock(world: WorldBuilder, origin: Offset): void {
  const { length, width, high, low } = HAMMOCK;
  const end = length / 2;
  world.place(origin, (prop) => {
    prop.solidBox(length, low + 0.12, width);
    for (const side of [-1, 1]) {
      const [top, foot] = [side * end, side * (end - 0.16)];
      for (const leg of [-1, 1]) {
        const at = leg * width * 0.5;
        prop.shape(tube([foot, 0.02, at], [top, high + 0.06, at * 0.5], 0.016, 6), PALETTE.steel);
      }
      prop.shape(
        tube([foot, 0.02, -width * 0.5], [foot, 0.02, width * 0.5], 0.016, 6),
        PALETTE.steel,
      );
      prop.shape(
        tube([top, high + 0.06, -width * 0.25], [top, high + 0.06, width * 0.25], 0.018, 6),
        PALETTE.steel,
      );
    }
    prop.shape(tube([-end + 0.16, 0.02, 0], [end - 0.16, 0.02, 0], 0.016, 6), PALETTE.steel);
    // Stripes along the cloth, each hanging a little higher the farther out it is.
    const stripes = [PALETTE.leafGreen, PALETTE.sunlitCream, PALETTE.plasticRed];
    const count = 7;
    for (let stripe = 0; stripe < count; stripe += 1) {
      const across = (stripe / (count - 1)) * 2 - 1;
      const cloth = new PlaneGeometry(length - 0.06, width / count + 0.004, 14, 1);
      cloth.rotateX(-Math.PI / 2);
      const points = cloth.getAttribute('position');
      for (let index = 0; index < points.count; index += 1) {
        const along = points.getX(index) / end;
        // It is gathered at both ends.
        const spread = 1 - along ** 4 * 0.72;
        const aside = across * (width / 2 - width / count / 2) + points.getZ(index);
        const out = Math.abs(aside) / (width / 2);
        points.setZ(index, aside * spread);
        points.setY(index, low + (high - low) * along ** 2 + out ** 2 * 0.13 * (1 - along ** 2));
      }
      cloth.computeVertexNormals();
      prop.shape(cloth, stripes[Math.min(stripe, count - 1 - stripe) % 3] ?? PALETTE.leafGreen);
      const under = cloth.clone();
      const { index } = under;
      if (index) {
        const order = Array.from(index.array);
        under.setIndex(order.reverse());
        under.computeVertexNormals();
        prop.shape(under, PALETTE.bark);
      }
    }
  });
}

/** A bulb under an enamelled shade in the middle of the room; at night it lights it. */
export function addCeilingLamp(
  world: WorldBuilder,
  { ceiling = LAMP.ceiling, ...origin }: Offset & { readonly ceiling?: number },
): void {
  world.place(origin, (prop) => {
    const height = Math.min(LAMP.height, ceiling - LAMP.cord);
    prop.shape(tube([0, height + 0.12, 0], [0, ceiling, 0], 0.01, 4), PALETTE.rubber);
    prop.shape(new CylinderGeometry(0.04, 0.23, 0.13, 16, 1, true), PALETTE.turquoiseDeep, {
      y: height + 0.08,
    });
    prop.shape(new CylinderGeometry(0.225, 0.225, 0.004, 16), PALETTE.wallWhite, {
      y: height + 0.03,
    });
    const bulb = turned(
      [
        [0, -0.05],
        [0.045, -0.02],
        [0.05, 0.02],
        [0.02, 0.06],
      ],
      9,
    );
    prop.shape(glowing(bulb, 1.4), '#FFE9B0', { y: height });
    prop.glow({ y: height - 0.02 });
  });
}

/** A board with pegs for hats, one for each who may sleep here. Its front is towards -Z. */
export function addHatPegs(world: WorldBuilder, origin: Offset, places: readonly number[]): void {
  const [first, last] = [Math.min(...places), Math.max(...places)];
  world.place(origin, (prop) => {
    const width = last - first + 0.5;
    prop.box(PALETTE.woodDark, width, 0.09, 0.03, { x: (first + last) / 2, y: -0.045 }, 'wood');
    for (const x of places) prop.shape(tube([x, 0, 0], [x, 0.04, -0.1], 0.013, 5), PALETTE.wood);
  });
}
