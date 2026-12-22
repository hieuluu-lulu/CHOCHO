import { BoxGeometry, IcosahedronGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';

/**
 * Clump of leaves: a faceted ball whose corners are pushed in and out, so no two clumps are alike
 * and none is a perfect sphere. `seed` selects the irregularity.
 */
export function createFoliage(radius: number, seed: number): BufferGeometry {
  const clump = new IcosahedronGeometry(radius, 1);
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

/** Broad-crowned tree, about 4.5 m tall at scale 1. Decoration only: place it out of reach. */
export function addTree(
  world: WorldBuilder,
  { scale, ...origin }: Offset & { scale: number },
): void {
  world.place(origin, (prop) => {
    prop.cylinder(PALETTE.bark, 0.2 * scale, 2 * scale, { topRadius: 0.11 * scale, sides: 8 });
    const crown = [
      [PALETTE.deepFoliage, 1.25, 0, 2.7, 0],
      [PALETTE.leafGreen, 0.95, 0.75, 3.2, 0.3],
      [PALETTE.leafGreen, 0.85, -0.8, 2.95, 0.25],
      [PALETTE.leafLight, 0.75, -0.3, 3.6, -0.35],
      [PALETTE.deepFoliage, 0.8, 0.2, 2.6, -0.85],
    ] as const;
    for (const [color, radius, x, y, z] of crown) {
      addFoliage(prop, color, radius * scale, { x: x * scale, y: y * scale, z: z * scale });
    }
  });
}

const LEAF_LENGTH = 1.7;

/**
 * Banana plant with arching leaves, about 3 m tall at scale 1.6. Decoration only: its leaves droop
 * to head height, so keep the whole plant out of reach.
 */
export function addBananaPlant(
  world: WorldBuilder,
  { scale, ...origin }: Offset & { scale: number },
): void {
  world.place(origin, (prop) => {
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
