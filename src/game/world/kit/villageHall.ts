import { CylinderGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { createPitchedRoof } from './countryParts';
import { addStar } from './flagpole';
import { addLettering } from './lettering';
import { tube } from './shapes';

export const VILLAGE_HALL = { width: 11, depth: 8, porch: 2.2 } as const;
const HALF_X = VILLAGE_HALL.width / 2;
const FRONT = -VILLAGE_HALL.depth / 2;
const WALL_HEIGHT = 3.7;
const FLOOR = 0.14;
const WALL = '#EFCF7A';
const TRIM = PALETTE.wallWhite;
/** Underside and thickness of the slab over the porch; the hall's name stands on its edge. */
const CANOPY = { y: 2.75, height: 0.72 } as const;

/**
 * Nhà văn hóa thôn: the hall where a village meets, sings and watches the football together. A
 * front with a stepped gable and a star, its name over a porch on square pillars, folding doors,
 * and a tin roof behind. Its front looks towards -Z. The porch can be walked onto.
 */
export function addVillageHall(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const { width, depth, porch } = VILLAGE_HALL;
    prop.solidBox(width, 5.6, depth);
    prop.box(WALL, width, WALL_HEIGHT, depth, {}, 'plaster');
    prop.box(PALETTE.brick, width + 0.06, 0.45, depth + 0.06, {}, 'plaster');
    addFacade(prop);

    // The roof runs from the front to the back, its ends behind the gable and over the rear wall.
    const roof = createPitchedRoof({
      minX: -depth / 2,
      maxX: depth / 2 + 0.4,
      halfZ: HALF_X + 0.35,
      rise: 1.35,
      ridge: [-depth / 2, depth / 2 + 0.4],
    });
    prop.shape(roof, PALETTE.tinRoof, { y: WALL_HEIGHT, yaw: -Math.PI / 2 });

    const floor = { z: FRONT - porch / 2 };
    prop.solidBox(width, FLOOR, porch, floor);
    prop.box(PALETTE.stone, width, FLOOR, porch, floor, 'plaster');
    prop.box(PALETTE.brick, width - 0.3, 0.01, porch - 0.2, { ...floor, y: FLOOR }, 'plain');
    for (const x of [-HALF_X + 0.3, -HALF_X / 3, HALF_X / 3, HALF_X - 0.3]) {
      const at = { x, z: FRONT - porch + 0.28 };
      prop.solidBox(0.36, CANOPY.y, 0.36, at);
      prop.box(TRIM, 0.36, CANOPY.y, 0.36, at, 'plaster');
      prop.box(PALETTE.brick, 0.42, 0.45, 0.42, at, 'plaster');
    }
    const slab = { y: CANOPY.y, z: FRONT - porch / 2 - 0.1 };
    prop.solidBox(width + 0.4, 2.2, porch + 0.2, slab);
    prop.box(PALETTE.paperRed, width + 0.3, CANOPY.height, porch + 0.1, slab);
    prop.box(TRIM, width + 0.4, 0.1, porch + 0.2, { ...slab, y: CANOPY.y - 0.05 }, 'plaster');
    prop.box(
      TRIM,
      width + 0.4,
      0.1,
      porch + 0.2,
      { ...slab, y: CANOPY.y + CANOPY.height },
      'plaster',
    );
    addLettering(prop, 'NHÀ VĂN HÓA THÔN', {
      x: 0,
      y: CANOPY.y + 0.17,
      z: FRONT - porch - 0.15,
      height: 0.36,
      color: PALETTE.gold,
      depth: 0.04,
    });
    for (const x of [-3.3, 3.3]) prop.glow({ x, y: CANOPY.y - 0.15, z: FRONT - porch / 2 });
    prop.pool(4.6, { z: FRONT - porch - 1.2 });
  });
}

/** The front wall: a gable in three steps, three folding doors and a lamp over either side. */
function addFacade(prop: PropBuilder): void {
  const steps = [
    [VILLAGE_HALL.width + 0.2, 4.3],
    [VILLAGE_HALL.width * 0.62, 4.9],
    [VILLAGE_HALL.width * 0.3, 5.5],
  ] as const;
  for (const [width, top] of steps) {
    prop.box(WALL, width, top - 3, 0.36, { y: 3, z: FRONT }, 'plaster');
    prop.box(TRIM, width + 0.16, 0.12, 0.5, { y: top, z: FRONT }, 'plaster');
  }
  addStar(prop, 0.46, PALETTE.paperRed, { y: 4.78, z: FRONT - 0.2 });
  for (const x of [-3.3, 0, 3.3]) {
    const y = FLOOR;
    prop.box(TRIM, 2.3, 2.3, 0.05, { x, y, z: FRONT - 0.01 });
    for (let leaf = 0; leaf < 4; leaf += 1) {
      const at = { x: x + (leaf - 1.5) * 0.52, y, z: FRONT - 0.05 };
      prop.box(PALETTE.woodDark, 0.49, 2.2, 0.05, at, 'wood');
      prop.box(PALETTE.glass, 0.33, 0.8, 0.02, { ...at, y: y + 1.15, z: FRONT - 0.08 });
      prop.pane(0.33, 0.8, { ...at, y: y + 1.15, z: FRONT - 0.1 });
      prop.box(PALETTE.wood, 0.33, 0.75, 0.02, { ...at, y: y + 0.2, z: FRONT - 0.08 }, 'wood');
    }
  }
}

/** Loa phường: a bamboo pole with two horns, which wakes the village with music at half past five. */
export function addLoudspeakers(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const height = 5.4;
    prop.solidCylinder(0.11, height);
    prop.shape(tube([0, 0, 0], [0, height, 0], 0.08, 7, 0.055), PALETTE.bambooOld);
    prop.cylinder(PALETTE.stone, 0.26, 0.2, { topRadius: 0.2, sides: 8 });
    for (const [yaw, y] of [
      [0.5, height - 0.3],
      [-2.2, height - 0.85],
    ] as const) {
      const horn = new CylinderGeometry(0.34, 0.07, 0.6, 12).rotateX(-Math.PI / 2);
      prop.shape(horn.translate(0, 0, -0.42), PALETTE.steel, { y, yaw });
      const mouth = new CylinderGeometry(0.3, 0.3, 0.02, 12).rotateX(-Math.PI / 2);
      prop.shape(mouth.translate(0, 0, -0.725), PALETTE.gateCharcoal, { y, yaw });
      prop.cylinder(PALETTE.gateCharcoal, 0.1, 0.2, { y: y - 0.1, sides: 8 });
    }
  });
}

/** Lưới bóng chuyền: a volleyball net between two poles along X, and the lines of its court. */
export function addVolleyballNet(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const half = 3.4;
    const [bottom, top] = [1.45, 2.35];
    for (const x of [-half, half]) {
      prop.solidCylinder(0.09, 2.5, { x });
      prop.shape(tube([x, 0, 0], [x, 2.5, 0], 0.05, 6), PALETTE.bambooOld);
    }
    // Nobody walks through the net. It hangs low enough for a child to have to go round it.
    prop.barrierBox(half * 2, 1.9, 0.12, { y: bottom - 0.02 });
    for (const [y, thick] of [
      [top, 0.05],
      [bottom, 0.025],
    ] as const) {
      prop.box(PALETTE.wallWhite, half * 2, thick, 0.03, { y });
    }
    for (let row = 1; row < 5; row += 1) {
      const y = bottom + ((top - bottom) * row) / 5;
      prop.box(PALETTE.wallWhite, half * 2, 0.012, 0.012, { y });
    }
    for (let column = 1; column < 22; column += 1) {
      const x = -half + (column / 22) * half * 2;
      prop.box(PALETTE.wallWhite, 0.012, top - bottom, 0.012, { x, y: bottom });
    }
    const reach = 4.2;
    for (const z of [-reach, reach]) prop.box(TRIM, half * 2 - 0.3, 0.012, 0.07, { z });
    for (const x of [-half + 0.2, half - 0.2]) prop.box(TRIM, 0.07, 0.012, reach * 2, { x });
  });
}
