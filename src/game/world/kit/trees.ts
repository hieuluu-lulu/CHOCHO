import {
  BoxGeometry,
  CircleGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { applyBoxUv } from '../surfaces';
import type { Offset, Placer, PropBuilder } from '../WorldBuilder';
import { tubeBetween } from './tubes';

/**
 * Clump of leaves: a faceted ball whose corners are pushed in and out, so no two clumps are alike
 * and none is a perfect sphere. `seed` selects the irregularity.
 */
export function createFoliage(radius: number, seed: number): BufferGeometry {
  // Small clumps get by with a fifth of the facets.
  const clump = new IcosahedronGeometry(radius, radius < 0.7 ? 0 : 1);
  const positions = clump.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    // Corners shared between faces are stored once per face; rounding gives them the same push.
    const key = [x, y, z].map((value) => Math.round((value / radius) * 100));
    const wave = Math.sin(
      (key[0] ?? 0) * 12.9898 + (key[1] ?? 0) * 78.233 + (key[2] ?? 0) * 37.719 + seed,
    );
    const noise = wave * 43758.5453;
    const push = 0.84 + (noise - Math.floor(noise)) * 0.32;
    positions.setXYZ(i, x * push, y * push, z * push);
  }
  // The geometry has no shared vertices, so this yields one flat normal per facet.
  clump.computeVertexNormals();
  return clump;
}

/** Adds a clump of leaves to a prop. */
export function addFoliage(prop: PropBuilder, color: string, radius: number, at: Offset): void {
  const seed = (at.x ?? 0) * 7.1 + (at.y ?? 0) * 13.3 + (at.z ?? 0) * 17.7 + radius * 31;
  prop.shape(createFoliage(radius, seed), color, at);
}

export interface TreeOptions extends Offset {
  /** Height of the bare trunk. Above head height, so the crown needs no collision. */
  readonly trunk: number;
  /** Radius of the crown. */
  readonly crown: number;
  /** A green shade tree, or a flame tree (phượng) in red blossom. */
  readonly kind: 'shade' | 'flame';
  /** Brick planter around the foot, which can be climbed. */
  readonly planter?: 'square' | 'round';
}

const SHADE = [PALETTE.leafGreen, PALETTE.leafLight, PALETTE.deepFoliage];
const FLAME = [PALETTE.flameRed, PALETTE.flameOrange, PALETTE.leafGreen];

/** Tree with a clear trunk and a broad, umbrella-shaped crown. */
export function addTree(
  scope: Placer,
  { trunk, crown, kind, planter, ...origin }: TreeOptions,
): void {
  const girth = 0.11 + crown * 0.06;
  scope.place(origin, (prop) => {
    prop.solidCylinder(girth * 1.15, trunk);
    const bark = new LatheGeometry(
      [
        new Vector2(girth * 1.7, 0),
        new Vector2(girth * 1.15, 0.3),
        new Vector2(girth, trunk * 0.5),
        new Vector2(girth * 0.8, trunk + crown * 0.3),
      ],
      10,
    );
    prop.shape(bark, PALETTE.bark);

    const tones = kind === 'flame' ? FLAME : SHADE;
    const middle = trunk + crown * 0.5;
    addFoliage(prop, PALETTE.deepFoliage, crown * 0.72, { y: middle });
    addFoliage(prop, tones[0] ?? PALETTE.leafGreen, crown * 0.5, { y: trunk + crown * 1.02 });
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2 + 0.4;
      const [x, z] = [Math.cos(angle) * crown * 0.62, Math.sin(angle) * crown * 0.62];
      const y = middle - crown * 0.08 + (i % 2) * crown * 0.16;
      addFoliage(prop, tones[i % 3] ?? PALETTE.leafGreen, crown * 0.48, { x, y, z });
      if (i % 2 === 0) {
        prop.shape(
          tubeBetween([0, trunk * 0.9, 0], [x * 0.8, y, z * 0.8], girth * 0.35),
          PALETTE.bark,
        );
      }
    }

    if (kind === 'flame') addFallenPetals(prop, crown);
    if (planter === 'square') addSquarePlanter(prop, girth * 2 + 1.1);
    if (planter === 'round') addRoundPlanter(prop, girth + 1.3);
  });
}

/** Petals that have dropped around a flame tree. */
function addFallenPetals(prop: PropBuilder, reach: number): void {
  for (let i = 0; i < 40; i += 1) {
    // A fixed spiral, so the scatter is the same every time.
    const angle = i * 2.4;
    const distance = 0.9 + (((i * 37) % 100) / 100) * reach;
    const petal = new CircleGeometry(0.07, 5).rotateX(-Math.PI / 2);
    prop.shape(petal, i % 3 === 0 ? PALETTE.flameOrange : PALETTE.flameRed, {
      x: Math.cos(angle) * distance,
      y: 0.045,
      z: Math.sin(angle) * distance,
    });
  }
}

function addSquarePlanter(prop: PropBuilder, side: number): void {
  prop.solidBox(side, 0.42, side);
  prop.box(PALETTE.white, side, 0.34, side, {}, 'brick');
  prop.box(PALETTE.stone, side + 0.08, 0.08, side + 0.08, { y: 0.34 }, 'plaster');
  prop.box(PALETTE.soil, side - 0.24, 0.02, side - 0.24, { y: 0.41 });
}

function addRoundPlanter(prop: PropBuilder, radius: number): void {
  prop.solidCylinder(radius, 0.45);
  const wall = new LatheGeometry(
    [new Vector2(radius, 0), new Vector2(radius, 0.37), new Vector2(radius - 0.22, 0.37)],
    24,
  );
  applyBoxUv(wall, 'brick');
  prop.shape(wall, PALETTE.white, {}, 'brick');
  const rim = new LatheGeometry(
    [
      new Vector2(radius + 0.04, 0.37),
      new Vector2(radius + 0.04, 0.45),
      new Vector2(radius - 0.26, 0.45),
      new Vector2(radius - 0.26, 0.37),
    ],
    24,
  );
  prop.shape(rim, PALETTE.stone);
  prop.cylinder(PALETTE.soil, radius - 0.25, 0.02, { y: 0.4, sides: 24 });
}

const LEAF_LENGTH = 1.7;

/**
 * Banana plant with arching leaves. At scale 1.9 the trunk is a barrier and the lowest leaf tip
 * stays above head height, so it can stand where the player walks.
 */
export function addBananaPlant(
  scope: Placer,
  { scale, ...origin }: Offset & { scale: number },
): void {
  scope.place(origin, (prop) => {
    prop.solidCylinder(0.16 * scale, 1.5 * scale);
    prop.cylinder(PALETTE.leafLight, 0.14 * scale, 1.5 * scale, {
      topRadius: 0.09 * scale,
      sides: 8,
    });
    for (let i = 0; i < 7; i += 1) {
      const leaf = createLeaf(0.75 + (i % 3) * 0.2).scale(scale, scale, scale);
      prop.shape(leaf, i % 2 === 0 ? PALETTE.banana : PALETTE.leafGreen, {
        y: 1.42 * scale,
        yaw: (i / 7) * Math.PI * 2,
      });
    }
  });
}

/** Thin blade along +X that rises, then droops and tapers towards the tip. */
function createLeaf(lift: number): BoxGeometry {
  const leaf = new BoxGeometry(LEAF_LENGTH, 0.03, 0.42, 6, 1, 2);
  leaf.translate(LEAF_LENGTH / 2, 0, 0);
  const positions = leaf.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    const t = positions.getX(i) / LEAF_LENGTH;
    const fold = Math.abs(positions.getZ(i)) * 0.35;
    positions.setY(i, positions.getY(i) + fold + LEAF_LENGTH * (lift * t - (lift + 0.25) * t * t));
    positions.setZ(i, positions.getZ(i) * (1 - 0.7 * t * t));
  }
  leaf.computeVertexNormals();
  return leaf;
}
