import { BoxGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { tube, turned } from './shapes';

const LACQUER = '#6E2A1C';
const GRAIN = ['#7A4A2C', '#855334'] as const;

/** A wide wooden bed, its long side along X. One lies this high over the floor. */
export const WOODEN_BED = { length: 1.94, width: 1.26, height: 0.45 } as const;
/** How high its two ends are, and how thick. */
const END = { head: 0.92, foot: 0.62, thick: 0.06 } as const;

/**
 * Giường gỗ: a bed of old wood for two, with a carved head at the end towards +X, a sedge mat, two
 * pillows and a flowered blanket folded at the feet.
 */
export function addWoodenBed(world: WorldBuilder, origin: Offset): void {
  const { length, width, height } = WOODEN_BED;
  world.place(origin, (prop) => {
    prop.solidBox(length, height, width);
    const slab = 0.12;
    prop.box(GRAIN[1], length - 0.08, slab, width - 0.06, { y: height - slab }, 'wood');
    for (const [side, high] of [
      [1, END.head],
      [-1, END.foot],
    ] as const) {
      const x = side * (length / 2 - END.thick / 2);
      prop.box(GRAIN[0], END.thick, high - 0.24, width - 0.1, { x, y: 0.2 }, 'wood');
      prop.box(LACQUER, END.thick + 0.03, 0.06, width, { x, y: high - 0.06 }, 'wood');
      for (const end of [-1, 1]) {
        const at = { x, z: end * (width / 2 - 0.05) };
        const post = turned(
          [
            [0.03, 0],
            [0.05, 0.05],
            [0.045, high - 0.06],
            [0.06, high],
            [0.035, high + 0.05],
            [0, high + 0.08],
          ],
          8,
        );
        prop.shape(post, LACQUER, at);
      }
      // A panel is let into each end, with a gilt flower in the one at the head.
      const inner = x - side * (END.thick / 2 + 0.004);
      prop.box(LACQUER, 0.012, high - 0.44, width - 0.4, { x: inner, y: 0.3 }, 'wood');
    }
    for (let petal = 0; petal < 6; petal += 1) {
      const angle = (petal / 6) * Math.PI * 2;
      const leaf = new SphereGeometry(1, 7, 5).scale(0.01, 0.034, 0.02).translate(0, 0.045, 0);
      prop.shape(leaf.rotateX(angle), PALETTE.gold, { x: length / 2 - END.thick - 0.012, y: 0.68 });
    }
    const sheet = (wide: number, deep: number, lift: number, color: string): void => {
      const flat = new PlaneGeometry(wide, deep).rotateX(-Math.PI / 2);
      prop.shape(flat, color, { y: height + lift });
    };
    const inside = length - END.thick * 2;
    sheet(inside - 0.02, width - 0.08, 0.006, '#B4453A');
    sheet(inside - 0.12, width - 0.22, 0.01, '#E9D9A0');
    for (const side of [-1, 1])
      prop.box(side < 0 ? '#F7F3E8' : '#E8B7A8', 0.26, 0.09, 0.46, {
        x: length / 2 - 0.25,
        y: height + 0.01,
        z: side * 0.29,
      });
    const blanket = { x: -length / 2 + 0.24, y: height + 0.01 };
    prop.box('#C8637E', 0.3, 0.11, width - 0.24, blanket);
    prop.box('#F2D7A0', 0.31, 0.03, width - 0.23, { ...blanket, y: height + 0.05 });
  });
}

export const VANITY = { width: 0.86, depth: 0.42, height: 0.68 } as const;

/**
 * Bàn trang điểm: a small table with a drawer and a round mirror, a comb and a powder box on it, and
 * a stool. Its front is towards -Z.
 */
export function addVanity(world: WorldBuilder, origin: Offset): void {
  const { width, depth, height } = VANITY;
  world.place(origin, (prop) => {
    prop.solidBox(width, height + 0.2, depth);
    prop.box(PALETTE.wood, width, 0.04, depth, { y: height - 0.04 }, 'wood');
    const drawer = { y: height - 0.2, z: 0.01 };
    prop.box(PALETTE.bark, width - 0.08, 0.16, depth - 0.06, drawer, 'wood');
    for (const side of [-1, 1]) {
      const knob = { x: side * 0.2, y: height - 0.14, z: -depth / 2 + 0.02 };
      prop.box(PALETTE.gold, 0.05, 0.03, 0.03, knob);
      for (const end of [-1, 1])
        prop.box(PALETTE.woodDark, 0.045, height - 0.04, 0.045, {
          x: side * (width / 2 - 0.04),
          z: end * (depth / 2 - 0.04),
        });
    }
    // The mirror stands on the table and leans a little back.
    const round = (radius: number, thick: number): CylinderGeometry =>
      new CylinderGeometry(radius, radius, thick, 22);
    const upright = Math.PI / 2 + 0.12;
    const at = { y: height + 0.36, z: depth / 2 - 0.09 };
    prop.shape(round(0.27, 0.03).rotateX(upright), PALETTE.woodDark, at);
    prop.shape(round(0.235, 0.034).rotateX(upright), '#CFE3E6', { ...at, z: at.z - 0.002 });
    prop.box(PALETTE.woodDark, 0.3, 0.05, 0.12, { y: height, z: depth / 2 - 0.09 }, 'wood');
    prop.cylinder('#E8B7A8', 0.05, 0.05, { x: 0.26, y: height, z: -0.02, sides: 12 });
    prop.cylinder(PALETTE.gold, 0.052, 0.015, { x: 0.26, y: height + 0.05, z: -0.02, sides: 12 });
    prop.box(PALETTE.accentTurquoise, 0.15, 0.014, 0.035, { x: -0.22, y: height, z: -0.05 });
    const stool = { z: -depth / 2 - 0.2 };
    prop.solidCylinder(0.16, 0.38, stool);
    prop.cylinder('#C8637E', 0.16, 0.05, { ...stool, y: 0.36, sides: 14 });
    for (const leg of [0, 1, 2]) {
      const angle = (leg / 3) * Math.PI * 2;
      const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
      prop.shape(
        tube([dx * 0.14, 0, dz * 0.14], [dx * 0.1, 0.36, dz * 0.1], 0.018, 5),
        PALETTE.woodDark,
        stool,
      );
    }
  });
}

/** Ảnh cưới: the two of them on their wedding day, in a gilt frame. It looks towards -Z. */
export function addWeddingPhoto(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.box(PALETTE.gold, 0.5, 0.62, 0.03, {});
    prop.box('#E9DFC8', 0.42, 0.54, 0.012, { y: 0.04, z: -0.016 });
    for (const [x, robe, tall] of [
      [-0.085, '#3F5F92', 0.03],
      [0.085, PALETTE.paperRed, 0],
    ] as const) {
      const body = new BoxGeometry(0.15, 0.24 + tall, 0.012).translate(0, 0.17 + tall / 2, -0.026);
      prop.shape(body, robe, { x });
      const head = { x, y: 0.35 + tall, z: -0.028 };
      prop.shape(new SphereGeometry(0.052, 10, 8).scale(1, 1.1, 0.3), '#E9B98E', head);
      // Khăn đóng: both wear the turban that goes with the long robe.
      prop.shape(new CylinderGeometry(0.058, 0.052, 0.035, 14).scale(1, 1, 0.35), robe, {
        ...head,
        y: head.y + 0.045,
        z: -0.03,
      });
    }
  });
}
