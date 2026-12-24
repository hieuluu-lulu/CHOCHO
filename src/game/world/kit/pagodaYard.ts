import { CylinderGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { addClump } from '../foliage/clump';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { faceted, tube, turned } from './shapes';
import { lump } from './streetLife';

const BRONZE = '#7D6238';
const WORN = '#A58A4E';
/** Tall enough that nobody hops onto it. */
const OUT_OF_REACH = 2.4;

/** How high the sand of the great burner lies. */
export const BURNER_SAND = 1.2;

/**
 * Đỉnh hương: the great bronze burner in the court of a pagoda, on three legs, with dragons for
 * handles, its sand full of incense.
 */
export function addGreatBurner(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(0.78, OUT_OF_REACH);
    prop.shape(
      faceted(new CylinderGeometry(0.98, 1.06, 0.2, 8)).rotateY(Math.PI / 8),
      PALETTE.stone,
      { y: 0.1 },
    );
    prop.shape(
      faceted(new CylinderGeometry(0.82, 0.88, 0.14, 8)).rotateY(Math.PI / 8),
      PALETTE.stone,
      { y: 0.27 },
    );
    for (let leg = 0; leg < 3; leg += 1) {
      const angle = (leg / 3) * Math.PI * 2 + 0.5;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      prop.shape(
        tube([cos * 0.46, 0.32, sin * 0.46], [cos * 0.52, 0.72, sin * 0.52], 0.08, 7, 0.12),
        BRONZE,
      );
      prop.shape(lump(0.12, 0.06, 0.12), WORN, { x: cos * 0.46, y: 0.37, z: sin * 0.46 });
    }
    prop.shape(
      turned(
        [
          [0.2, 0.56],
          [0.52, 0.64],
          [0.7, 0.84],
          [0.68, 1.02],
          [0.58, 1.12],
          [0.7, 1.2],
          [0.7, 1.26],
          [0.62, 1.26],
          [0.6, 1.2],
        ],
        20,
      ),
      BRONZE,
    );
    prop.shape(new TorusGeometry(0.7, 0.03, 5, 22).rotateX(Math.PI / 2), WORN, { y: 0.9 });
    prop.shape(new CylinderGeometry(0.61, 0.61, 0.03, 18), '#B9AD98', { y: BURNER_SAND - 0.015 });
    for (const side of [-1, 1]) {
      const z = side;
      prop.shape(tube([0, 1.04, z * 0.66], [0, 1.2, z * 0.9], 0.055, 6), WORN);
      prop.shape(tube([0, 1.2, z * 0.9], [0, 1.52, z * 0.84], 0.055, 6, 0.045), WORN);
      prop.shape(lump(0.09, 0.08, 0.12), WORN, { y: 1.56, z: z * 0.8 });
    }
    // What others have lit, some of it burnt down; the glow is at the tip.
    for (let stick = 0; stick < 24; stick += 1) {
      const angle = stick * 2.4;
      const reach = 0.1 + Math.sqrt(stick / 24) * 0.4;
      const tall = 0.16 + ((stick * 7) % 5) * 0.06;
      const [x, z] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      const [tx, tz] = [x * 1.12, z * 1.12];
      prop.shape(tube([x, BURNER_SAND, z], [tx, BURNER_SAND + tall, tz], 0.008, 3), '#B5483C');
      prop.shape(lump(0.011, 0.016, 0.011), stick % 3 ? '#FF9A4D' : '#8A8378', {
        x: tx,
        y: BURNER_SAND + tall,
        z: tz,
      });
    }
  });
}

/** From the pole outwards; the last strip has all five, one under the other. */
const RAYS = ['#2F5FA8', '#F2C230', '#D9362B', '#F8F5EC', '#EE7F2B'] as const;

/** Cờ Phật giáo: the flag of five colours on a bamboo pole, flying towards +X. */
export function addBuddhistFlag(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const [height, tall, strip] = [6.2, 1.15, 0.3];
    prop.solidCylinder(0.1, height);
    prop.shape(tube([0, 0, 0], [0, height, 0], 0.06, 7, 0.035), PALETTE.bambooOld);
    prop.cylinder(PALETTE.stone, 0.3, 0.2, { topRadius: 0.2, sides: 8 });
    const y = height - 0.3 - tall;
    RAYS.forEach((color, index) => {
      // Not a board: each strip hangs a little farther into the wind than the last.
      const at = { x: 0.08 + strip * (index + 0.5), z: Math.sin(index * 1.3) * 0.05 };
      prop.box(color, strip + 0.01, tall, 0.025, { ...at, y: y - index * 0.015, yaw: 0.12 });
      prop.box(color, strip, tall / 5 + 0.004, 0.025, {
        x: 0.08 + strip * 5.5,
        z: 0.02,
        y: y - 0.09 + (4 - index) * (tall / 5),
        yaw: 0.12,
      });
    });
  });
}

/** Đèn đá: a lantern of stone beside a way. */
export function addStoneLantern(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(0.24, OUT_OF_REACH);
    prop.shape(
      faceted(
        turned(
          [
            [0.34, 0],
            [0.34, 0.12],
            [0.16, 0.24],
            [0.12, 0.9],
            [0.3, 1.04],
            [0.3, 1.12],
            [0, 1.12],
          ],
          6,
        ),
      ),
      PALETTE.stone,
    );
    prop.shape(faceted(new CylinderGeometry(0.2, 0.2, 0.32, 6)), '#FFDF9A', { y: 1.28 });
    for (let post = 0; post < 6; post += 1) {
      const angle = (post / 6) * Math.PI * 2;
      const [x, z] = [Math.sin(angle) * 0.22, Math.cos(angle) * 0.22];
      prop.shape(tube([x, 1.1, z], [x, 1.46, z], 0.035, 4), PALETTE.stone);
    }
    prop.shape(
      faceted(
        turned(
          [
            [0.46, 1.44],
            [0.42, 1.52],
            [0.14, 1.72],
            [0.06, 1.76],
            [0.09, 1.84],
            [0, 1.94],
          ],
          6,
        ),
      ),
      PALETTE.stone,
    );
  });
}

/** Chậu sen: a great glazed jar with lotus growing in it. */
export function addLotusJar(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(0.44, 0.66);
    prop.shape(
      turned(
        [
          [0.28, 0],
          [0.46, 0.34],
          [0.44, 0.56],
          [0.48, 0.62],
          [0.42, 0.62],
          [0.4, 0.56],
        ],
        14,
      ),
      '#4F7F8C',
    );
    prop.shape(new CylinderGeometry(0.41, 0.41, 0.02, 14), '#3F5F4A', { y: 0.55 });
    for (let leaf = 0; leaf < 5; leaf += 1) {
      const angle = leaf * 1.9;
      const top = 0.78 + (leaf % 3) * 0.14;
      const [x, z] = [Math.cos(angle) * 0.34, Math.sin(angle) * 0.34];
      prop.shape(tube([x * 0.3, 0.55, z * 0.3], [x, top, z], 0.012, 4), '#5E8F3C');
      prop.shape(
        turned(
          [
            [0.24, 0.05],
            [0.12, 0],
            [0, 0.03],
          ],
          9,
        ),
        leaf % 2 ? PALETTE.leafGreen : PALETTE.leafLight,
        { x, y: top, z },
      );
    }
    for (const [x, z, top] of [
      [0.08, 0.05, 1.24],
      [-0.16, -0.1, 1.06],
    ] as const) {
      prop.shape(tube([0, 0.55, 0], [x, top, z], 0.012, 4), '#5E8F3C');
      for (let petal = 0; petal < 7; petal += 1)
        prop.shape(
          lump(0.05, 0.1, 0.022)
            .translate(0, 0.075, 0)
            .rotateX(0.55)
            .rotateY((petal / 7) * Math.PI * 2),
          petal % 2 ? '#F5A9BC' : '#F9C6D0',
          { x, y: top - 0.03, z },
        );
      prop.shape(lump(0.045), '#F2C94C', { x, y: top + 0.03, z });
    }
  });
}

/** Chậu cây: a little pine that somebody has shaped for years, in a flat stone bowl. */
export function addBonsai(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(1, 0.7, 0.7);
    prop.box(PALETTE.stone, 0.7, 0.5, 0.5, {}, 'plaster');
    prop.box('#8A4B32', 1, 0.2, 0.66, { y: 0.5 }, 'plaster');
    prop.box(PALETTE.soil, 0.9, 0.02, 0.56, { y: 0.69 });
    prop.shape(tube([0.1, 0.68, 0], [-0.12, 1, 0.04], 0.07, 6, 0.055), PALETTE.bark);
    prop.shape(tube([-0.12, 1, 0.04], [0.16, 1.36, 0], 0.055, 6, 0.03), PALETTE.bark);
    prop.shape(tube([-0.06, 1.04, 0.04], [-0.42, 1.16, 0], 0.035, 5, 0.02), PALETTE.bark);
    for (const [x, y, radius] of [
      [-0.44, 1.22, 0.24],
      [0.36, 1.2, 0.2],
      [0.14, 1.48, 0.27],
    ] as const)
      addClump(prop, PALETTE.deepFoliage, radius, { x, y }, { flat: 0.6, light: 1.25 });
  });
}
