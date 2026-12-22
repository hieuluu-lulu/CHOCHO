import { ConeGeometry, CylinderGeometry, ExtrudeGeometry, Shape, Vector2 } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyRidgeUv } from '../surfaces';
import type { Placer } from '../WorldBuilder';

/**
 * Height of everything meant to keep the player out. A jump lifts the feet 1.11 m, from the ground
 * or from the 1.1 m of anything that can be climbed, so 2.4 m is never cleared.
 */
export const BARRIER_HEIGHT = 2.4;
const BASE_HEIGHT = 0.42;
const TRIM_HEIGHT = 0.07;
/**
 * How far the tiled cap overhangs the wall face. Keep it below the player radius minus the camera
 * clearance, or the camera pulls in when walking along the wall.
 */
const CAP_LIP = 0.08;
const CAP_COLLIDER_HEIGHT = 0.12;
const CAP_PEAK = 0.24;
const FENCE_THICKNESS = 0.22;

/** A straight run: its center, and its extent along X and Z. The longer extent is its direction. */
interface Run {
  readonly x: number;
  readonly z: number;
  readonly sizeX: number;
  readonly sizeZ: number;
}

/** Limewashed wall on a brick base with a tiled cap. */
export function addWall(
  scope: Placer,
  {
    x,
    z,
    sizeX,
    sizeZ,
    height = BARRIER_HEIGHT,
    color = PALETTE.limewash,
  }: Run & {
    readonly height?: number;
    readonly color?: string;
  },
): void {
  scope.place({ x, z }, (prop) => {
    prop.solidBox(sizeX, height, sizeZ);
    prop.solidBox(sizeX + CAP_LIP * 2, CAP_COLLIDER_HEIGHT, sizeZ + CAP_LIP * 2, { y: height });

    const bodyHeight = height - BASE_HEIGHT - TRIM_HEIGHT;
    prop.box(PALETTE.white, sizeX, BASE_HEIGHT, sizeZ, {}, 'brick');
    prop.box(color, sizeX, bodyHeight, sizeZ, { y: BASE_HEIGHT }, 'plaster');
    const trim = { y: height - TRIM_HEIGHT };
    prop.box(PALETTE.sunlitCream, sizeX + 0.04, TRIM_HEIGHT, sizeZ + 0.04, trim, 'plaster');

    const alongX = sizeX >= sizeZ;
    const length = Math.max(sizeX, sizeZ) + CAP_LIP * 2;
    const halfWidth = Math.min(sizeX, sizeZ) / 2 + CAP_LIP;
    const cap = { y: height, yaw: alongX ? Math.PI / 2 : 0 };
    prop.shape(createCap(length, halfWidth), PALETTE.white, cap, 'roof');
  });
}

/** Ridge-shaped tiled cap running along Z, resting on y = 0. */
function createCap(length: number, halfWidth: number): ExtrudeGeometry {
  const profile = new Shape([
    new Vector2(-halfWidth, 0),
    new Vector2(halfWidth, 0),
    new Vector2(halfWidth, 0.06),
    new Vector2(0, CAP_PEAK),
    new Vector2(-halfWidth, 0.06),
  ]);
  const geometry = new ExtrudeGeometry(profile, { depth: length, bevelEnabled: false });
  geometry.translate(0, 0, -length / 2);
  applyRidgeUv(geometry, 'z');
  return geometry;
}

/**
 * Low wall carrying iron railings with spear tips: the yard behind stays visible, but nothing
 * gets through or over.
 */
export function addFence(
  scope: Placer,
  {
    x,
    z,
    sizeX,
    sizeZ,
    wall = PALETTE.limewash,
    paint = PALETTE.gateCharcoal,
  }: Run & {
    readonly wall?: string;
    readonly paint?: string;
  },
): void {
  const length = Math.max(sizeX, sizeZ);
  scope.place({ x, z, yaw: sizeX >= sizeZ ? 0 : Math.PI / 2 }, (prop) => {
    prop.solidBox(length, BARRIER_HEIGHT, FENCE_THICKNESS);
    prop.box(PALETTE.white, length, 0.3, FENCE_THICKNESS, {}, 'brick');
    prop.box(wall, length, 0.42, FENCE_THICKNESS, { y: 0.3 }, 'plaster');
    prop.box(PALETTE.stone, length + 0.02, 0.06, FENCE_THICKNESS + 0.06, { y: 0.72 }, 'plaster');
    prop.asTrim((iron) => {
      iron.box(paint, length, 0.04, 0.04, { y: 0.9 });
      iron.box(paint, length, 0.04, 0.04, { y: 2.1 });
      const bars = Math.max(Math.round(length / 0.2), 1);
      for (let i = 0; i < bars; i += 1) {
        const x = -length / 2 + ((i + 0.5) / bars) * length;
        // Open-ended: the ends of a bar are never seen.
        iron.shape(new CylinderGeometry(0.018, 0.018, 1.5, 4, 1, true), paint, { x, y: 1.53 });
        iron.shape(new ConeGeometry(0.036, 0.1, 4, 1, true), paint, { x, y: 2.33 });
      }
    });
  });
}

/** Square post that ends a fence or turns its corner. */
export function addFencePost(
  scope: Placer,
  { x, z, wall = PALETTE.limewash }: { x: number; z: number; wall?: string },
): void {
  scope.place({ x, z }, (prop) => {
    prop.solidBox(0.3, BARRIER_HEIGHT + 0.1, 0.3);
    prop.box(PALETTE.white, 0.3, 0.3, 0.3, {}, 'brick');
    prop.box(wall, 0.28, 2.1, 0.28, { y: 0.3 }, 'plaster');
    prop.box(PALETTE.stone, 0.36, 0.08, 0.36, { y: 2.4 }, 'plaster');
  });
}

/**
 * Old unplastered brick wall with remnants of render and a ragged top, as around an empty plot.
 * `random` decides where the patches are.
 */
export function addBrickWall(
  scope: Placer,
  { x, z, sizeX, sizeZ }: Run,
  random: () => number,
): void {
  const length = Math.max(sizeX, sizeZ);
  const thickness = Math.min(sizeX, sizeZ);
  scope.place({ x, z, yaw: sizeX >= sizeZ ? 0 : Math.PI / 2 }, (prop) => {
    prop.solidBox(length, BARRIER_HEIGHT + 0.2, thickness);
    prop.box(PALETTE.white, length, BARRIER_HEIGHT, thickness, {}, 'brick');

    // Broken courses along the top.
    for (let at = -length / 2; at < length / 2 - 0.3;) {
      const piece = Math.min(0.4 + random() * 0.9, length / 2 - at);
      const height = 0.08 + Math.floor(random() * 3) * 0.11;
      prop.box(
        PALETTE.white,
        piece,
        height,
        thickness,
        { x: at + piece / 2, y: BARRIER_HEIGHT },
        'brick',
      );
      at += piece + (random() < 0.3 ? 0.25 : 0);
    }
    // What is left of the render, on both faces.
    const patches = Math.max(Math.round(length / 2.2), 1);
    for (let i = 0; i < patches; i += 1) {
      const width = Math.min(0.9 + random() * 1.4, length);
      const height = 0.6 + random() * 1.3;
      const patchX = (random() - 0.5) * (length - width);
      const patchY = random() * (BARRIER_HEIGHT - height);
      const color = random() < 0.5 ? PALETTE.limewash : PALETTE.sunlitCream;
      prop.box(color, width, height, thickness + 0.04, { x: patchX, y: patchY }, 'plaster');
    }
  });
}
