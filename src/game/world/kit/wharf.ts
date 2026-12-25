import { TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addCrate } from './props';
import { JETTY_HEIGHT } from './riverside';
import { tube } from './shapes';
import { HEAPS, lump, type VendorGoods } from './streetLife';
import { addThatch } from './thatch';

const WATER_BARRIER = 6;
const RAIL = 0.14;
const PLANK = 0.36;

export interface WharfOptions extends Offset {
  /** How far the walk reaches out, along -Z, and the length and depth of the head across it. */
  readonly reach: number;
  readonly length: number;
  readonly depth: number;
  readonly width?: number;
  /** What has just been unloaded, on either side of the walk. */
  readonly goods: readonly [VendorGoods, VendorGoods];
}

/**
 * Bến ghe: a walk of planks from the bank to a long head across its end, where boats lie
 * alongside. Old tyres hang along its edge, poles to moor at stand at the corners, and on one
 * half a thatched roof keeps the sun off what has been unloaded. Whoever walks there is kept
 * out of the water by unseen barriers, as on a jetty.
 */
export function addWharf(
  world: WorldBuilder,
  { reach, length, depth, width = 2, goods, ...origin }: WharfOptions,
): void {
  world.within(origin, () => {
    world.place({}, (prop) => {
      const edge = -reach - depth;
      addDeck(prop, width, reach, 0);
      addDeck(prop, length, depth, -reach);
      closeSides(prop, { reach, length, depth, width });
      addPiles(prop, { reach, length, depth, width });
      // Tyres along the edge, where the boats rub against it.
      for (let index = 0; index < 6; index += 1) {
        const tyre = new TorusGeometry(0.21, 0.075, 6, 12).scale(1, 1, 0.8);
        const x = (index / 5 - 0.5) * (length - 1.4);
        prop.shape(tyre, PALETTE.rubber, { x, y: JETTY_HEIGHT - 0.2, z: edge - 0.06 });
        const rope = tube(
          [x, JETTY_HEIGHT, edge + 0.04],
          [x, JETTY_HEIGHT - 0.05, edge - 0.06],
          0.018,
          4,
        );
        prop.shape(rope, PALETTE.sunlitCream);
      }
      addShelter(prop, { x: length / 2 - 1.9, z: -reach - depth * 0.42 });
      for (const [index, kind] of goods.entries()) {
        const x = index === 0 ? length / 2 - 1.9 : -length / 2 + 1.7;
        addLoad(prop, kind, { x, z: -reach - depth * 0.36 });
      }
    });
    const back = -reach - 0.42;
    world.within({ y: JETTY_HEIGHT }, () => {
      addCrate(world, { x: length / 2 - 0.62, z: back, size: 0.52, yaw: 0.2 });
      addCrate(world, { x: -length / 2 + 0.6, z: back, size: 0.5, yaw: -0.14 });
      addCrate(world, { x: -length / 2 + 0.62, y: 0.5, z: back, size: 0.36, yaw: 0.4 });
    });
  });
}

/** Planks across the way out, from `from` on. */
function addDeck(prop: PropBuilder, width: number, length: number, from: number): void {
  prop.solidBox(width, JETTY_HEIGHT, length, { z: from - length / 2 });
  // A long head is planked across its short side.
  const across = width > length;
  const span = across ? width : length;
  const planks = Math.round(span / PLANK);
  const plank = span / planks;
  for (let index = 0; index < planks; index += 1) {
    const color = (index * 7) % 5 === 1 ? PALETTE.sunlitCream : PALETTE.wood;
    const short = (index % 3) * 0.04;
    const at = (index + 0.5) * plank;
    if (across)
      prop.box(
        color,
        plank - 0.025,
        0.05,
        length - short,
        { x: at - span / 2, y: JETTY_HEIGHT - 0.05, z: from - length / 2 },
        'wood',
      );
    else
      prop.box(
        color,
        width - short,
        0.05,
        plank - 0.025,
        { y: JETTY_HEIGHT - 0.05, z: from - at },
        'wood',
      );
  }
}

interface Plan {
  readonly reach: number;
  readonly length: number;
  readonly depth: number;
  readonly width: number;
}

/** Nobody walks off it: along the walk, round the head, and beside where the two meet. */
function closeSides(prop: PropBuilder, { reach, length, depth, width }: Plan): void {
  const [half, end] = [width / 2, length / 2];
  prop.barrierBox(length + RAIL * 2, WATER_BARRIER, RAIL, { z: -reach - depth - RAIL / 2 });
  for (const side of [-1, 1]) {
    const beside = side * (half + RAIL / 2);
    prop.barrierBox(RAIL, WATER_BARRIER, reach, { x: beside, z: -reach / 2 });
    prop.barrierBox(RAIL, WATER_BARRIER, depth + RAIL, {
      x: side * (end + RAIL / 2),
      z: -reach - depth / 2,
    });
    const wing = end - half;
    prop.barrierBox(wing, WATER_BARRIER, RAIL, {
      x: side * (half + wing / 2),
      z: -reach + RAIL / 2,
    });
  }
}

/** The posts it stands on, the beams on them, and the poles to moor at. */
function addPiles(prop: PropBuilder, { reach, length, depth, width }: Plan): void {
  const post = (x: number, z: number, height = JETTY_HEIGHT + 0.4): void => {
    prop.cylinder(PALETTE.woodDark, 0.08, height, { x, y: -0.4, z, sides: 6 });
  };
  for (const side of [-1, 1]) {
    for (let z = -0.3; z > -reach; z -= 1.7) post(side * (width / 2 - 0.08), z);
    prop.box(
      PALETTE.woodDark,
      0.1,
      0.12,
      reach,
      { x: side * (width / 2 - 0.08), y: JETTY_HEIGHT - 0.17, z: -reach / 2 },
      'wood',
    );
  }
  for (const z of [-reach - 0.12, -reach - depth + 0.12]) {
    const posts = Math.round(length / 2.2);
    for (let index = 0; index <= posts; index += 1) post((index / posts - 0.5) * (length - 0.3), z);
    prop.box(PALETTE.woodDark, length, 0.12, 0.1, { y: JETTY_HEIGHT - 0.17, z }, 'wood');
  }
  for (const x of [-length / 2 + 0.16, 0, length / 2 - 0.16]) {
    const z = -reach - depth + 0.2;
    prop.solidCylinder(0.08, 1, { x, z });
    prop.shape(tube([x, -0.4, z], [x + 0.03, 1.15, z], 0.075, 6, 0.06), PALETTE.woodDark);
    prop.cylinder(PALETTE.sunlitCream, 0.095, 0.14, { x, y: 0.62, z, sides: 7 });
  }
}

/** Four poles and a small roof of thatch. */
function addShelter(prop: PropBuilder, { x, z }: { x: number; z: number }): void {
  const [halfX, halfZ, high] = [1.35, 0.85, 2.35];
  for (const sideX of [-1, 1])
    for (const sideZ of [-1, 1]) {
      const foot = { x: x + sideX * halfX, z: z + sideZ * halfZ };
      prop.shape(
        tube([foot.x, JETTY_HEIGHT, foot.z], [foot.x, high, foot.z], 0.05, 6, 0.042),
        PALETTE.bambooOld,
      );
      prop.solidCylinder(0.07, high, foot);
    }
  addThatch(
    prop,
    {
      minX: -halfX - 0.35,
      maxX: halfX + 0.35,
      halfZ: halfZ + 0.4,
      rise: 0.72,
      ridge: [-halfX + 0.2, halfX - 0.2],
    },
    { x, y: high - 0.08, z },
  );
}

/** Two baskets heaped with what the boats have brought, and a sack or two beside them. */
function addLoad(prop: PropBuilder, kind: VendorGoods, { x, z }: { x: number; z: number }): void {
  const y = JETTY_HEIGHT;
  prop.solidBox(1.5, 0.5, 0.6, { x, y, z });
  HEAPS[kind].slice(0, 2).forEach(([color, size], index) => {
    const at = { x: x + (index - 0.5) * 0.74, z: z + (index - 0.5) * 0.12 };
    prop.cylinder(PALETTE.strawShade, 0.24, 0.3, { ...at, y, topRadius: 0.32, sides: 10 });
    prop.cylinder(PALETTE.straw, 0.335, 0.04, { ...at, y: y + 0.28, sides: 10 });
    for (let piece = 0; piece < 9; piece += 1) {
      const angle = piece * 2.4;
      const reach = piece === 0 ? 0 : 0.1 + (piece % 2) * 0.1;
      prop.shape(lump(size), color, {
        x: at.x + Math.cos(angle) * reach,
        y: y + 0.36 + (piece === 0 ? size : (piece % 3) * 0.03),
        z: at.z + Math.sin(angle) * reach,
      });
    }
  });
}
